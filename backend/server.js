require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const Replicate = require('replicate');
const sharp = require('sharp');
const fetch = require('node-fetch');
const { v4: uuidv4 } = require('uuid');
const sql = require('mssql');
const fs = require('fs');
const path = require('path');
const { uploadImageFromUrl } = require('./utils/azureStorage');

const app = express();
const PORT = process.env.PORT || 5000;

const replicate = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN,
});

const TTAPI_KEY = process.env.TTAPI_KEY || "be396f95-696d-c7f0-5066-07ad81b37cbb";
const TTAPI_BASE_URL = "https://api.ttapi.io/midjourney/v1";

const SAM_BACKGROUNDS = {
    "1": "extreme winter blizzard, HEAVY SNOWSTORM, DARK grey stormy sky, violent wind, nearly ZERO visibility, HARSH and BRUTAL cold",
    "2": "cold grey winter day, light snowfall, OVERCAST grey sky, bare frozen trees, quiet winter forest",
    "3": "late autumn, grey foggy morning, bare branches, dead brown leaves scattered on wet ground",
    "4": "mid autumn day, brown and orange leaves falling gently, half-bare trees, cool afternoon light",
    "5": "beautiful autumn forest, golden yellow and bright orange leaves on trees, warm sunlight",
    "6": "peak autumn beauty, vibrant red, orange, yellow and gold leaves, bright autumn sunshine",
    "7": "early spring emerging, bare branches with SMALL GREEN BUDS opening, GREEN GRASS patches",
    "8": "beautiful early spring day, trees covered with FRESH LIGHT GREEN leaves, cherry blossoms",
    "9": "ultimate spring paradise, BRILLIANT EMERALD GREEN grass meadow, EXPLOSION of colorful wildflowers, LUSH VIBRANT GREEN grass"
};

console.log('🔍 Environment Debug:');
console.log('DATABASE_URL:', process.env.DATABASE_URL ? 'Set ✅' : 'Not set ❌');
console.log('TTAPI_KEY:', process.env.TTAPI_KEY ? 'Set ✅' : 'Not set ❌');
console.log('REPLICATE_API_TOKEN:', process.env.REPLICATE_API_TOKEN ? 'Set ✅' : 'Not set ❌');

const imageRequests = new Map();

// Middleware setup
const allowedOrigins = [
    'https://boggart-app-f6eueeftawdka3cu.israelcentral-01.azurewebsites.net',
    'http://localhost:3000',
    'http://localhost:5000',
    'http://127.0.0.1:3000'
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            console.log("❌ CORS Blocked Origin:", origin);
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['X-Exported-At', 'Content-Disposition'], // admin download
    credentials: true,
    optionsSuccessStatus: 200
}));

app.options('*', cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));

// database space check on activity (set up in admin.js; at most once an hour)
let checkDatabaseSpace = null;
app.use((req, res, next) => { if (checkDatabaseSpace) checkDatabaseSpace(); next(); });

/* Helper Functions */

// Polling mechanism to wait for Replicate AI prediction completion.
async function waitForReplicate(prediction) {
    let status = prediction;
    while (status.status !== "succeeded" && status.status !== "failed") {
        await new Promise(res => setTimeout(res, 3000));
        status = await replicate.predictions.get(prediction.id);
    }
    if (status.status === "failed") throw new Error("Replicate process failed");
    return status.output;
}

// The prompt engineering engine – converts form answers into a descriptive AI prompt.
// ---- Question numbers (must match the CSV files in /public) -----------------
// First_Questionnaire.csv  (before): 0..77
// Third_Questionnaire.csv  (after):  0..78  (78 = "how threatening is the figure now")
// Second_Questionnaire.csv (boggart): 79..97
const FORM1_LAST_ID = 77;
const FORM3_LAST_ID = 78;
const FORM2_FIRST_ID = 79;
const FORM2_LAST_ID = 97;
const FORM2_PAIN_DURATION_ID = 82; // months, INT column
// Lists (body map, multi choice) are saved as "a, b, c" and objects (body map
// with most-painful area, colour wheel) as JSON text — see asText().

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const asText = (v) => (Array.isArray(v) ? v.join(', ') : (v !== null && typeof v === 'object' ? JSON.stringify(v) : v));

function generatePainDescription(answers, intensityFromForm1) {
    try {
        console.log("🐍 Server - Generating prompt using Python logic");
        console.log("🔧 Server - intensityFromForm1 received:", intensityFromForm1);
        console.log("🔧 Server - All received answers:", answers);

        // Question IDs of the current Second_Questionnaire.csv
        const Q = { location: 79, size: 86, depth: 87, color: 88, shape: 89, border: 90,
            textureTouch: 91, textureStroke: 92, textureHold: 93 };
        // Scale ranges of the size / depth questions in the CSV — update if the CSV changes.
        const SIZE_MAX = 10;
        const DEPTH_MAX = 10;

        // Body-map answers arrive as { painAreas: [...] } or as a plain array of keys
        const rawLocation = answers[Q.location];
        const areas = Array.isArray(rawLocation) ? rawLocation : (rawLocation?.painAreas || []);
        const location = areas.length
            ? areas.map(a => String(a).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
            : ["general body"];
        const locationText = Array.isArray(location) ? location.join(", ") : location;

        const duration = answers[Q.size];
        const depth = answers[Q.depth];
        const colorAnswer = answers[Q.color];
        let color = colorAnswer?.name || colorAnswer || "red";
        // Questions 89–93 are answered on a 1–10 scale (saved as-is in the DB).
        // The image rules below were written for 1–5, so the answer is mapped
        // to 1–5 only here: 1–2→1, 3–4→2, 5–6→3, 7–8→4, 9–10→5.
        const DESCRIPTION_SCALE_MAX = 10;
        const to5 = (v) => {
            const n = Number(v);
            if (!Number.isFinite(n) || v === null || v === '') return undefined;
            return Math.min(5, Math.max(1, Math.ceil(n * 5 / DESCRIPTION_SCALE_MAX)));
        };
        const shape = to5(answers[Q.shape]);
        const border = to5(answers[Q.border]);
        const textureTouch = to5(answers[Q.textureTouch]);
        const textureStroke = to5(answers[Q.textureStroke]);
        const textureHold = to5(answers[Q.textureHold]);

        const intensityRaw = intensityFromForm1 || 5;
        const intensity = Math.min(10, Math.max(0, Math.round(intensityRaw)));

        console.log("🎨 Server - Extracted values:", {
            location: locationText, duration, depth, color, shape, border,
            textureTouch, textureStroke, textureHold, intensity
        });

        const painEntity = "creature";
        const intensityLevels = {
            0: "indifferent", 1: "apathetic", 2: "uninterested", 3: "disinterested",
            4: "bored", 5: "uneasy", 6: "worried", 7: "anxious", 8: "agitated",
            9: "angry", 10: "furious"
        };
        const intensityDesc = intensityLevels[intensity] || "unknown";
        const size = Number(duration) <= SIZE_MAX / 2 ? "short" : "tall";
        const thickness = Number(depth) <= DEPTH_MAX / 2 ? "thin" : "thick";

        const shapes = {
            1: "rounded", 2: "soft", 3: "nothing", 4: "defined", 5: "sharp"
        };
        const shapeDesc = shapes[shape] || "undefined";
        const borderDesc = border >= 3 ? "" : "blurred into the background";

        const textureTypes = {
            "1,2": "watery", "3,4": "runny", "5,5": "syrupy",
            "4,5": "creamy with soft texture", "4,4": "bumpy slime"
        };
        const textureKey = `${textureTouch},${textureStroke}`;
        const textureDesc = textureTypes[textureKey] || "gritty";

        let feature = "no distinct feature";
        if (thickness === "thin" && textureTouch <= 2 && textureStroke <= 2) {
            feature = "runny/watery/bloby";
        } else if (thickness === "thin" && textureTouch >= 4 && textureStroke >= 4) {
            feature = "brittle scales";
        } else if (thickness === "thick" && textureTouch <= 2 && textureStroke <= 2) {
            feature = "creamy with soft texture";
        } else if (thickness === "thick" && textureTouch >= 4 && textureStroke >= 4) {
            feature = "bumpy slime";
        }

        const description = `Animated ${painEntity} in Pixar-art style that is ${intensityDesc} and has ${locationText}. ` +
            `It is ${size} and ${thickness}. ${color} colors. ` +
            `The creature is ${shapeDesc}, ${textureDesc}, ${borderDesc} and has ${feature}.` +
            `Clear, well-lit scene with sharp focus, simple uncluttered background, no fog, no haze, no heavy shadows.`;

        console.log("✅ Server - Final Python-style prompt:", description);
        return description;

    } catch (error) {
        console.error('❌ Server - Error generating Python-style prompt:', error);
        return "Animated creature in Pixar-art style that represents pain. It has red colors and rough texture.";
    }
}

let globalPool = null;

// Manages the secure connection pool to Azure SQL Database.
// Keeps the whole-number part of a typed number, at most maxDigits digits (null if none),
// so it always fits an INT column.
function digitsOnly(value, maxDigits) {
    if (value === undefined || value === null) return null;
    // the first run of digits: "25.5" → 25, "30 שנים" → 30
    const match = String(value).match(/\d+/);
    return match ? Number(match[0].slice(0, maxDigits)) : null;
}

// ---- Text never too long for its column -------------------------------------
// On first connection we read the maximum length of every text column from the
// database itself (INFORMATION_SCHEMA), so a long answer is cut to fit instead
// of making SQL reject the whole save. Columns without a limit (MAX) and
// number columns are left alone. The forms already limit typing; this is the
// safety net.
let columnLimits = null; // { 'table.column': maxChars }

async function loadColumnLimits(pool) {
    try {
        const result = await pool.request().query(`
            SELECT TABLE_NAME, COLUMN_NAME, CHARACTER_MAXIMUM_LENGTH AS maxLen
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE CHARACTER_MAXIMUM_LENGTH > 0`);
        columnLimits = {};
        for (const row of result.recordset) columnLimits[`${row.TABLE_NAME}.${row.COLUMN_NAME}`] = row.maxLen;
        console.log('📏 Column limits loaded:', Object.keys(columnLimits).length);
    } catch (e) {
        console.error('⚠️ Could not read column limits:', e.message);
        columnLimits = null; // try again on the next connection
    }
}

function columnLimit(table, column) {
    return (columnLimits && columnLimits[`${table}.${column}`]) || null;
}

function fit(table, column, value) {
    if (typeof value !== 'string') return value;
    const max = columnLimit(table, column);
    if (max && value.length > max) {
        console.warn(`✂️ ${table}.${column}: ${value.length} chars cut to ${max}`);
        return value.slice(0, max);
    }
    return value;
}

function normalizePhone(phone) {
    if (phone === undefined || phone === null) return null;
    let digits = String(phone).replace(/\D/g, '');
    if (digits.startsWith('972')) digits = '0' + digits.slice(3);
    return digits.slice(0, 15) || null; // phone numbers have at most 15 digits
}

// Short code shown to the participant ("error code for the research team"),
// e.g. DB_2628 = text too long for its column, ETIMEOUT = database did not answer.
function dbErrorCode(error) {
    if (error && error.number) return `DB_${error.number}`;
    if (error && error.code) return String(error.code);
    return 'DB_ERROR';
}

async function getDbConnection() {
    try {
        if (globalPool) {
            try {
                await globalPool.request().query('SELECT 1');
                return globalPool;
            } catch (e) {
                // the old connection broke: close it and open a new one below
                globalPool.close().catch(() => {});
                globalPool = null;
            }
        }
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL environment variable is not set.');
        }

        const connectionString = process.env.DATABASE_URL;
        const params = {};
        connectionString.split(';').forEach(pair => {
            if (pair.trim()) {
                const eq = pair.indexOf('=');
                const key = eq > 0 ? pair.slice(0, eq) : '';
                const value = eq > 0 ? pair.slice(eq + 1) : '';
                if (key && value) params[key.trim()] = value.trim();
            }
        });

        const config = {
            server: params.Server,
            database: params['Initial Catalog'] || params.Database,
            user: params['User ID'] || params['User Id'],
            password: params.Password,
            // mssql reads the timeouts at this level; inside `options` the
            // connection timeout was ignored (default 15s), which is too short
            // when the Azure database is waking up after a quiet period.
            connectionTimeout: 60000,
            requestTimeout: 60000,
            options: {
                encrypt: true,
                trustServerCertificate: false,
                enableArithAbort: true
            },
            pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
        };

        // one more try if the first connection fails (e.g. database waking up)
        for (let attempt = 1; ; attempt++) {
            try {
                globalPool = await new sql.ConnectionPool(config).connect();
                break;
            } catch (connectError) {
                console.error(`❌ Azure SQL connect attempt ${attempt} failed:`, connectError.message);
                if (attempt >= 2) throw connectError;
                await new Promise(resolve => setTimeout(resolve, 5000));
            }
        }
        console.log('✅ Connected to Azure SQL Server successfully!');
        if (!columnLimits) await loadColumnLimits(globalPool);
        return globalPool;

    } catch (error) {
        console.error('❌ Azure SQL connection error:', error.message);
        throw error;
    }
}

// Checks the status of a Midjourney job via TTAPI.
async function checkTTAPIStatus(ttapiJobId) {
    try {
        const response = await axios.post(`${TTAPI_BASE_URL}/fetch`, {
            jobId: ttapiJobId
        }, {
            headers: {
                "TT-API-KEY": TTAPI_KEY,
                "Content-Type": "application/json"
            },
            timeout: 30000
        });
        return response.data;
    } catch (error) {
        console.error('Error checking TTAPI status:', error.response?.data || error.message);
        throw error;
    }
}

// Orchestrates the full image lifecycle: Generation, Polling, Azure Upload, and SQL Update.
async function handleTTAPIProcess(requestId, prompt) {
    try {
        console.log(`🎨 Sending request to TTAPI for: ${requestId}`);
        const ttapiResponse = await axios.post(`${TTAPI_BASE_URL}/imagine`, {
            prompt: `${prompt} --ar 1:1 --stylize 500`,
            mode: "fast",
            timeout: 300
        }, {
            headers: {
                "TT-API-KEY": TTAPI_KEY,
                "Content-Type": "application/json"
            },
            timeout: 60000
        });

        const ttapiJobId = ttapiResponse.data?.data?.jobId || ttapiResponse.data?.jobId;

        if (!ttapiJobId) {
            throw new Error('No job ID received from TTAPI');
        }

        console.log(`✅ TTAPI job created: ${ttapiJobId} for request: ${requestId}`);

        if (imageRequests.has(requestId)) {
            imageRequests.set(requestId, {
                ...imageRequests.get(requestId),
                ttapiJobId: ttapiJobId
            });
        }

        const checkStatusRecursively = async (attempt = 1, maxAttempts = 30) => {
            try {
                console.log(`🔍 Checking TTAPI status for ${requestId}, attempt ${attempt}/${maxAttempts}`);

                const statusData = await checkTTAPIStatus(ttapiJobId);
                const status = statusData?.status;

                if (status === "SUCCESS") {
                    const primaryUrl = statusData?.data?.discordImage;
                    const fallbackUrl = statusData?.data?.cdnImage || statusData?.data?.url;
                    const imageUrl = primaryUrl || fallbackUrl;

                    if (imageUrl) {
                        try {
                            const request = imageRequests.get(requestId);
                            if (request && request.form1Id === 'demo') {
                                console.log(`🎭 Demo Mode: Image generated for request ${requestId}. Skipping Azure & SQL.`);

                                imageRequests.set(requestId, {
                                    ...request,
                                    status: 'completed',
                                    completedAt: new Date(),
                                    imageUrl: imageUrl
                                });
                                return;
                            }

                            if (request && request.form1Id) {
                                console.log('📤 Uploading image to Azure Storage...');
                                let azureUrl;
                                try {
                                    azureUrl = await uploadImageFromUrl(primaryUrl || fallbackUrl);
                                } catch (uploadErr) {
                                    if (primaryUrl && fallbackUrl && primaryUrl !== fallbackUrl) {
                                        console.warn('⚠️ Primary image URL failed, trying fallback:', uploadErr.message);
                                        azureUrl = await uploadImageFromUrl(fallbackUrl);
                                    } else {
                                        throw uploadErr;
                                    }
                                }
                                console.log('✅ Azure URL:', azureUrl);

                                const pool = await getDbConnection();
                                await pool.request()
                                    .input('imageUrl', azureUrl)
                                    .input('originalTtapiUrl', imageUrl)
                                    .input('form1Id', request.form1Id)
                                    .query(`
                                        UPDATE [form2-Boggart] 
                                        SET image_url = @imageUrl, 
                                            original_ttapi_url = @originalTtapiUrl
                                        WHERE [Number_tested] = @form1Id
                                    `);

                                console.log(`✅ Database updated for form1Id: ${request.form1Id}`);

                                imageRequests.set(requestId, {
                                    ...request,
                                    status: 'completed',
                                    completedAt: new Date(),
                                    imageUrl: imageUrl,
                                    azureUrl: azureUrl
                                });
                            }
                        } catch (dbError) {
                            console.error('❌ Error in completion process:', dbError);
                        }
                    } else {
                        throw new Error('Image URL not found in TTAPI response');
                    }
                } else if (status === "FAILED") {
                    throw new Error(`TTAPI generation failed`);
                } else if (attempt >= maxAttempts) {
                    throw new Error(`TTAPI timeout`);
                } else {
                    setTimeout(() => checkStatusRecursively(attempt + 1, maxAttempts), 10000);
                }
            } catch (error) {
                console.error(`❌ Error in TTAPI check:`, error.message);
                imageRequests.set(requestId, {
                    ...imageRequests.get(requestId),
                    status: 'failed',
                    error: error.message,
                    completedAt: new Date()
                });
            }
        };

        setTimeout(() => checkStatusRecursively(), 15000);

    } catch (error) {
        console.error(`❌ Error in TTAPI process:`, error.message);
        imageRequests.set(requestId, {
            ...imageRequests.get(requestId),
            status: 'failed',
            error: error.message,
            completedAt: new Date()
        });
    }
}

/* Questionnaire & Data Submission Endpoints */
// Accounts, page-by-page saving, login and password reset: see accounts.js
const { requireAuth } = require('./accounts')(app, {
    sql, getDbConnection, fit, columnLimit, digitsOnly, normalizePhone, asText, range,
    dbErrorCode, generatePainDescription,
    FORM1_LAST_ID, FORM3_LAST_ID, FORM2_FIRST_ID, FORM2_LAST_ID, FORM2_PAIN_DURATION_ID,
});
// researcher tools: usage, Excel download, cleanup, 85% e-mail
checkDatabaseSpace = require('./admin')(app, {
    sql, getDbConnection, requireAuth, dbErrorCode,
    FORM1_LAST_ID, FORM3_LAST_ID, FORM2_FIRST_ID, FORM2_LAST_ID,
}).checkSpace;

/* Image Generation & Midjourney Endpoints */

// Initializes a new image request, generates a UUID, and starts the AI process.
app.post('/api/create-image', async (req, res) => {
    try {
        const { answers, prompt, form1Id } = req.body;

        if (!prompt || !form1Id) {
            return res.status(400).json({
                message: 'Prompt is required',
                success: false
            });
        }

        // One image per participant: going Back and finishing the boggart
        // questionnaire again must not pay for a second image.
        if (form1Id !== 'demo') {
            for (const [id, r] of imageRequests.entries()) {
                if (String(r.form1Id) === String(form1Id) && r.status !== 'failed') {
                    return res.status(200).json({ requestId: id, alreadyRequested: true, success: true });
                }
            }
            try {
                const pool = await getDbConnection();
                const existing = await pool.request().input('form1Id', sql.Int, parseInt(form1Id, 10))
                    .query('SELECT TOP 1 image_url FROM [form2-Boggart] WHERE Number_tested = @form1Id AND image_url IS NOT NULL');
                if (existing.recordset.length > 0) {
                    return res.status(200).json({ alreadyCreated: true, success: true });
                }
            } catch (e) {
                console.warn('⚠️ Could not check for an existing image:', e.message);
            }
        }

        const requestId = uuidv4();

        imageRequests.set(requestId, {
            requestId,
            status: 'processing',
            createdAt: new Date(),
            prompt,
            answers,
            form1Id
        });

        console.log(`📝 Created new image request: ${requestId}`);
        handleTTAPIProcess(requestId, prompt);

        res.status(200).json({
            requestId,
            message: 'Image request created successfully',
            estimatedTime: '1-2 minutes',
            success: true
        });

    } catch (error) {
        console.error('❌ Error creating image request:', error);
        res.status(500).json({
            message: 'Internal server error',
            error: error.message,
            success: false
        });
    }
});

// Saves the user's choice (index 0-3) from the generated 2x2 Midjourney grid.
app.post('/api/save-selected-image', async (req, res) => {
    try {
        const { form1Id, selectedImageIndex } = req.body;

        // דילוג על שמירה ב-DB במצב דמו
        if (form1Id === 'demo') {
            console.log('🎭 Demo Mode: skipping save-selected-image DB update');
            return res.json({ success: true, demo: true });
        }

        const pool = await getDbConnection();
        await pool.request()
            .input('form1Id', form1Id)
            .input('selectedIndex', selectedImageIndex)
            .query(`
                UPDATE [form2-Boggart] 
                SET selected_image_index = @selectedIndex
                WHERE [Number_tested] = @form1Id
            `);

        res.json({ success: true });
    } catch (error) {
        console.error('Error saving selected image:', error);
        res.status(500).json({ error: error.message });
    }
});

// Allows the frontend to poll for the status and URL of a specific image request.
app.get('/api/check-status/:requestId', (req, res) => {
    try {
        const { requestId } = req.params;
        const request = imageRequests.get(requestId);

        if (!request) {
            return res.status(404).json({
                message: 'Request not found',
                success: false
            });
        }

        res.status(200).json({
            requestId,
            status: request.status,
            createdAt: request.createdAt,
            completedAt: request.completedAt,
            imageUrl: request.imageUrl,
            error: request.error,
            ttapiJobId: request.ttapiJobId,
            success: true
        });

    } catch (error) {
        console.error(`❌ Error checking status:`, error);
        res.status(500).json({
            message: 'Internal server error',
            error: error.message,
            success: false
        });
    }
});

// Proxy endpoints to bypass CORS issues when displaying external CDN images.
app.get('/api/proxy-image/:requestId', async (req, res) => {
    try {
        const { requestId } = req.params;
        const request = imageRequests.get(requestId);

        if (!request || !request.imageUrl) {
            return res.status(404).json({ error: 'Image not found' });
        }

        const response = await axios.get(request.imageUrl, {
            responseType: 'stream',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        res.setHeader('Content-Type', response.headers['content-type'] || 'image/png');
        res.setHeader('Access-Control-Allow-Origin', '*');
        response.data.pipe(res);

    } catch (error) {
        console.error('Error proxying image:', error);
        res.status(500).json({ error: 'Failed to load image' });
    }
});

// Proxy endpoints to bypass CORS issues when displaying external CDN images.
app.get('/api/proxy-url', async (req, res) => {
    try {
        const { url } = req.query;

        if (!url) {
            return res.status(400).json({ error: 'URL parameter required' });
        }

        const response = await axios.get(url, {
            responseType: 'stream',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        res.setHeader('Content-Type', response.headers['content-type'] || 'image/png');
        res.setHeader('Access-Control-Allow-Origin', '*');
        response.data.pipe(res);

    } catch (error) {
        console.error('Error proxying URL:', error);
        res.status(500).json({ error: 'Failed to load image' });
    }
});

// Retrieves the latest image status/URL for a specific Form1 ID.
app.get('/api/image-status-by-form/:form1Id', async (req, res) => {
    try {
        const { form1Id } = req.params;
        console.log(`🔍 Checking image status for form1Id: ${form1Id}`);

        let foundRequest = null;
        for (const [requestId, request] of imageRequests.entries()) {
            if (request.form1Id && request.form1Id.toString() === form1Id.toString()) {
                foundRequest = request;
                break;
            }
        }

        if (foundRequest) {
            console.log(`✅ Found request in memory with status: ${foundRequest.status}`);
            res.status(200).json({
                status: foundRequest.status,
                imageUrl: foundRequest.imageUrl,
                error: foundRequest.error,
                createdAt: foundRequest.createdAt,
                completedAt: foundRequest.completedAt,
                success: true
            });
        } else {
            console.log(`🔍 Request not found in memory, checking database...`);

            try {
                const pool = await getDbConnection();
                const result = await pool.request()
                    .input('form1Id', form1Id)
                    .query(`
                        SELECT image_url, selected_image_index 
                        FROM [form2-Boggart] 
                        WHERE [Number_tested] = @form1Id
                    `);

                if (result.recordset.length > 0 && result.recordset[0].image_url) {
                    console.log(`✅ Found completed image in database`);
                    res.status(200).json({
                        status: 'completed',
                        imageUrl: result.recordset[0].image_url,
                        success: true
                    });
                } else {
                    console.log(`❌ No image found for form1Id: ${form1Id}`);
                    res.status(200).json({
                        status: 'not_found',
                        message: 'No image generation found for this form',
                        success: true
                    });
                }
            } catch (dbError) {
                console.error('❌ Database error:', dbError);
                res.status(200).json({
                    status: 'not_found',
                    message: 'Unable to check database',
                    success: true
                });
            }
        }

    } catch (error) {
        console.error(`❌ Error checking image status for form1Id ${req.params.form1Id}:`, error);
        res.status(500).json({
            message: 'Internal server error',
            error: error.message,
            success: false
        });
    }
});

/* Daily Avatar & Weather Management */

// ---- days in Israel time ------------------------------------------------------
// The database clock is UTC, so a fill at 00:30 in Israel used to count as the
// day before. Every "today" / "yesterday" of the daily questionnaire is Israel's.
const israelToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date()); // YYYY-MM-DD
const IL_DATE = (col) => `CAST((${col} AT TIME ZONE 'UTC') AT TIME ZONE 'Israel Standard Time' AS DATE)`;
const IL_NOW_DATE = IL_DATE('SYSUTCDATETIME()');

// ---- where a participant is in the diary --------------------------------------
// 14 completed daily questionnaires → the 'after' questionnaire. Until it is
// filled the diary is closed. After it, counting starts again (a new round).
// users.after_done_at = when the last 'after' was finished (kept there because
// the admin cleanup deletes finished 'after' rows).
const DIARY_DAYS = 14;
const DIARY_DAYS_SQL = `(SELECT COUNT(DISTINCT ${IL_DATE('h.created_at')}) FROM UserCreatureHistory h
        WHERE h.username = u.username AND h.is_complete = 1
          AND (u.after_done_at IS NULL OR h.created_at > u.after_done_at))`;
const diaryStatus = async (pool, username) => {
    const r = await pool.request().input('username', sql.NVarChar, username)
        .query(`SELECT ${DIARY_DAYS_SQL} AS days FROM users u WHERE u.username = @username`);
    const days = r.recordset[0]?.days || 0;
    return { completedDays: days, mustDoAfter: days >= DIARY_DAYS };
};
const AFTER_FIRST = (res) => res.status(409).json({ success: false, error: 'AFTER_FIRST' });

// daily e-mail reminders at 8:00 (see reminders.js)
require('./reminders')(app, { sql, getDbConnection, IL_DATE, israelToday, DIARY_DAYS, DIARY_DAYS_SQL, siteUrl: allowedOrigins[0] });

// Fetches today's processed avatar image for the user, if one exists.
app.get('/api/get-daily-character/:username', async (req, res) => {
    const { username } = req.params;
    let pool;
    try {
        pool = await getDbConnection();
        const result = await pool.request()
            .input('username', sql.NVarChar, username)
            .query(`
                SELECT TOP 1 image_url, is_complete, sam_level, arousal_level, pain_level, energy_level
                FROM UserCreatureHistory 
                WHERE username = @username 
                AND ${IL_DATE('created_at')} = ${IL_NOW_DATE}
            `);

        if (result.recordset.length > 0) {
            const lastEntry = result.recordset[0];
            console.log(`✅ Found today's image for user: ${username}`);
            return res.json({
                success: true,
                imageUrl: lastEntry.image_url,
                isComplete: lastEntry.is_complete === true || lastEntry.is_complete === 1,
                samLevel: lastEntry.sam_level,
                arousalLevel: lastEntry.arousal_level,
                painLevel: lastEntry.pain_level,
                energyLevel: lastEntry.energy_level
            });
        }

        console.log(`ℹ️ No image found for today for user: ${username}`);
        res.json({ success: false });

    } catch (error) {
        console.error("❌ Database error in get-daily-character:", error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Returns the question index that SHOULD currently be displayed to the user.
app.get('/api/get-daily-question-index/:username', async (req, res) => {
  // (an error here used to crash the whole server: no try/catch around it)
  try {
    const pool = await getDbConnection();
    const TOTAL_QUESTIONS = 14;

    const userResult = await pool.request()
        .input('username', sql.NVarChar, req.params.username)
        .query('SELECT Number_tested AS form1Id FROM users WHERE username = @username');

    const recentResult = await pool.request()
        .input('username', sql.NVarChar, req.params.username)
        .query(`
            SELECT TOP 2 daily_question_index, is_complete, created_at
            FROM UserCreatureHistory 
            WHERE username = @username 
            ORDER BY created_at DESC
        `);

    let index = 0;
    const rows = recentResult.recordset;

    if (rows.length === 0) {
        index = 0;
    } else if (rows.length === 1) {
        // Only one entry ever — use its stored index as-is
        const isComplete = rows[0].is_complete === true || rows[0].is_complete === 1;
        index = isComplete
            ? (rows[0].daily_question_index + 1) % TOTAL_QUESTIONS
            : (rows[0].daily_question_index ?? 0);
    } else {
        // Two or more entries: rows[0] is the latest (today), rows[1] is the previous one
        const latestIsComplete = rows[0].is_complete === true || rows[0].is_complete === 1;
        if (latestIsComplete) {
            // Today already finished — its stored index already points to the next question
            index = rows[0].daily_question_index ?? 0;
        } else {
            // Today not finished yet — base today's question on the previous completed entry
            index = ((rows[1].daily_question_index ?? -1) + 1) % TOTAL_QUESTIONS;
        }
    }

    const status = await diaryStatus(pool, req.params.username);
    res.json({
        index,
        form1Id: userResult.recordset[0]?.form1Id || null,
        ...status   // completedDays, mustDoAfter
    });
  } catch (error) {
    console.error('❌ get-daily-question-index:', error.message);
    res.status(500).json({ success: false, index: 0, message: error.message });
  }
});

// Advanced workflow: Removes background, generates new SAM-based weather, and merges layers.
// עדכון מזג האוויר של האווטאר לפי מדד SAM (שליפה מה-DB, עיבוד תמונה והעלאה ל-Azure)
app.post('/api/update-avatar-weather', async (req, res) => {
    try {
        // פירוק הנתונים שהגיעו מגוף הבקשה 
        const {
            username,
            painLevel,
            samLevel,
            arousalLevel,
            energyLevel,
            feelingLevel,
            avatarDo,
            avatarNeed,
            avatarTells,
            dailyAnswer,
            isComplete
        } = req.body;

        const pool = await getDbConnection();
        // 14 days done: the 'after' questionnaire comes first
        if ((await diaryStatus(pool, username)).mustDoAfter) return AFTER_FIRST(res);

        // 1. שלב השליפה: קבלת קישור לתמונת המקור (הגריד) והאינדקס של היצור הנבחר מהדאטאבייס
        const userResult = await pool.request()
            .input('username', sql.NVarChar, username)
            .query(`
                SELECT b.image_url, b.selected_image_index 
                FROM [form2-Boggart] b 
                JOIN [users] u ON b.[Number_tested] = u.Number_tested 
                WHERE u.username = @username
            `);

        const originalImage = userResult.recordset[0]?.image_url;
        const selectedIndex = userResult.recordset[0]?.selected_image_index || 0;

        // בדיקה אם קיימת תמונה למשתמש, אם לא - החזרת שגיאה 404
        if (!originalImage) return res.status(404).json({ message: "Creature not found" });

        // הגדרת גובה היצור (בפיקסלים) לפי רמת האנרגיה שהמשתמש דיווח
        const energySizes = { "1": 300, "2": 450, "3": 600, "4": 800, "5": 920 };
        const targetHeight = energySizes[energyLevel?.toString()] || 600;

        // בחירת תיאור הרקע המתאים מתוך אובייקט SAM_BACKGROUNDS לפי הציון שניתן
        const backgroundDesc = SAM_BACKGROUNDS[samLevel.toString()] || SAM_BACKGROUNDS["5"];

        // --- שלב 1: חיתוך הדמות הנכונה מהגריד (Grid) לפני שליחה ל-AI ---
        // הורדת תמונת הגריד המקורית והפיכתה ל-Buffer
        const bgResFetch = await axios.get(originalImage, { responseType: 'arraybuffer' });
        const originalBuf = Buffer.from(bgResFetch.data);
        const origMeta = await sharp(originalBuf).metadata();

        // חישוב מיקום החיתוך (רבע מהתמונה המקורית - Midjourney מייצר גריד של 2x2)
        const halfW = Math.floor(origMeta.width / 2);
        const halfH = Math.floor(origMeta.height / 2);
        const left = (selectedIndex % 2) * halfW;
        const top = Math.floor(selectedIndex / 2) * halfH;

        // ביצוע החיתוך בפועל כדי לקבל רק את היצור שנבחר
        const croppedForAI = await sharp(originalBuf)
            .extract({ left, top, width: halfW, height: halfH })
            .toBuffer();

        // --- שלב 2: הסרת רקע (Background Removal) באמצעות Replicate ---
        console.log("🚀 Step 1: Removing background...");
        const removeBgPred = await replicate.predictions.create({
            version: "fb8af171cfa1616ddcf1242c093f9c46bcada5ad4cf6f2fbe8b81b330ec5c003",
            input: { image: `data:image/png;base64,${croppedForAI.toString('base64')}` }
        });
        // המתנה לסיום התהליך וקבלת קישור לתמונה השקופה
        const transparentCharUrl = await waitForReplicate(removeBgPred);

        // השהיית המערכת ל-8 שניות כדי למנוע עומס על ה-API (Rate Limiting)
        console.log("⏳ Waiting for API cooldown...");
        await new Promise(resolve => setTimeout(resolve, 8000));

        // --- שלב 3: יצירת רקע חדש (Background Generation) לפי רמת ה-SAM ---
        console.log("🚀 Step 2: Generating new background...");
        const bgPred = await replicate.predictions.create({
            version: "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
            input: {
                prompt: `Cinematic wide shot: ${backgroundDesc}, depth of field, 8k quality`,
                negative_prompt: "character, person, face, text, blurry", // מניעת יצירת דמויות נוספות ברקע
                width: 1024, height: 1024
            }
        });
        const backgroundUrlRaw = await waitForReplicate(bgPred);
        const backgroundUrl = Array.isArray(backgroundUrlRaw) ? backgroundUrlRaw[0] : backgroundUrlRaw;

        // --- שלב 4: הרכבת התמונה הסופית ושילוב שכבות (Composition) ---
        console.log("🎨 Composing final image...");
        // הורדת שתי התמונות (הדמות השקופה והרקע החדש) במקביל
        const [subRes, bgRes] = await Promise.all([
            axios.get(transparentCharUrl, { responseType: 'arraybuffer' }),
            axios.get(backgroundUrl, { responseType: 'arraybuffer' })
        ]);

        const charBuf = Buffer.from(subRes.data);
        const bgBuf = Buffer.from(bgRes.data);

        // יצירת שכבת דמות שקופה בגודל 1024x1024 ומיקום הדמות עליה כדי למנוע חיתוך רגליים
        const charLayer = await sharp({
            create: {
                width: 1024, height: 1024, channels: 4,
                background: { r: 0, g: 0, b: 0, alpha: 0 }
            }
        })
            .composite([{
                input: await sharp(charBuf)
                    .ensureAlpha()
                    .trim({ threshold: 10 }) // הסרת שוליים שקופים מיותרים מסביב לדמות
                    .extend({
                        top: 20, bottom: 40, left: 20, right: 20, // הוספת שוליים לביטחון
                        background: { r: 0, g: 0, b: 0, alpha: 0 }
                    })
                    .resize({
                        height: targetHeight - 40, // שינוי גודל הדמות לפי רמת האנרגיה
                        width: 950,
                        fit: 'inside'
                    })
                    .toBuffer(),
                gravity: 'south' // הצמדת הדמות לחלק התחתון (על ה"קרקע")
            }])
            .png().toBuffer();

        // הדבקה סופית של שכבת הדמות על הרקע החדש שנוצר
        const finalImageBuffer = await sharp(bgBuf)
            .resize(1024, 1024)
            .composite([{ input: charLayer, top: 0, left: 0 }])
            .png().toBuffer();

        // --- שלב 5: העלאת התמונה המוכנה ל-Azure Storage ---
        const today = israelToday(); // תאריך היום בישראל, YYYY-MM-DD
        const fileName = `${username}_${today}.png`;
        const azureUrl = await uploadImageFromUrl(`data:image/png;base64,${finalImageBuffer.toString('base64')}`, fileName);

        // עדכון index השאלה היומית רק כשמסיימים (isComplete = true)
        if (isComplete) {
            await pool.request()
                .input('username', sql.NVarChar, username)
                .query(`
                    UPDATE UserCreatureHistory 
                    SET daily_question_index = (daily_question_index + 1) % 14
                    WHERE username = @username
                `);
        }

        // --- שלב 6: שמירה או עדכון הנתונים בטבלת ההיסטוריה ב-SQL ---
        await pool.request()
            .input('username', sql.NVarChar, username)
            .input('url', sql.NVarChar, azureUrl)
            .input('pain', sql.Int, parseInt(painLevel))
            .input('sam', sql.Int, parseInt(samLevel))
            .input('arousal', sql.Int, parseInt(arousalLevel))
            .input('energy', sql.Int, parseInt(energyLevel))
            .input('feeling', sql.Int, parseInt(feelingLevel) || null)
            .input('do', sql.NVarChar, Array.isArray(avatarDo) ? avatarDo.join(', ') : (avatarDo || ""))
            .input('tells', sql.NVarChar, Array.isArray(avatarTells) ? avatarTells.join(', ') : (avatarTells || ""))
            .input('dailyAnswer', sql.NVarChar, dailyAnswer || "")
            .input('need', sql.NVarChar, avatarNeed || "")
            .input('today', sql.NVarChar, today)
            .input('isComplete', sql.Bit, isComplete)
            .query(`
               IF EXISTS (SELECT 1 FROM UserCreatureHistory WHERE username = @username AND ${IL_DATE('created_at')} = @today)
                BEGIN
                    UPDATE UserCreatureHistory 
                    SET image_url = @url, pain_level = @pain, sam_level = @sam, arousal_level = @arousal, 
                        energy_level = @energy, feeling_level = @feeling, avatar_do = @do, avatar_need = @need,
                        avatar_tells = @tells, daily_answer = @dailyAnswer, is_complete = @isComplete,
                        created_at = GETDATE()
                    WHERE username = @username AND ${IL_DATE('created_at')} = @today
                END
                ELSE
                BEGIN
                    INSERT INTO UserCreatureHistory 
                    (Number_tested, username, image_url, pain_level, sam_level, arousal_level, energy_level, 
                     feeling_level, avatar_do, avatar_need, avatar_tells, daily_answer, is_complete, created_at) 
                    VALUES ((SELECT Number_tested FROM users WHERE username = @username), @username, @url, @pain, @sam, @arousal, @energy, 
                            @feeling, @do, @need, @tells, @dailyAnswer, @isComplete, GETDATE())
                END
            `);

        console.log(`✅ Success! Creature updated for ${username}`);
        // החזרת תשובה חיובית עם הקישור לתמונה החדשה ב-Azure
        res.json({ success: true, avatarUrl: azureUrl });

    } catch (error) {
        console.error("❌ Process Failed:", error.message);
        res.status(500).json({ error: error.message });
    }
});

// Fetches the most recent creature image from the previous day.
// Returns: { success: true, imageUrl: string } or { success: false }
app.get('/api/get-last-creature/:username', async (req, res) => {
    const pool = await getDbConnection();
    const result = await pool.request()
        .input('username', sql.NVarChar, req.params.username)
        .query(`
            SELECT TOP 1 image_url 
            FROM UserCreatureHistory 
            WHERE username = @username 
            AND ${IL_DATE('created_at')} = DATEADD(day, -1, ${IL_NOW_DATE})
            ORDER BY created_at DESC
        `);

    if (result.recordset.length > 0) {
        res.json({ success: true, imageUrl: result.recordset[0].image_url });
    } else {
        res.json({ success: false });
    }
});

// Updates the post-avatar questionnaire fields (steps 4-8) without regenerating the image.
// Marks the daily entry as complete and advances the daily question index.
app.post('/api/update-avatar-data', async (req, res) => {
    const { username, feelingLevel, avatarDo, avatarNeed, avatarTells, dailyAnswer } = req.body;
    try {
        const pool = await getDbConnection();
        if ((await diaryStatus(pool, username)).mustDoAfter) return AFTER_FIRST(res);
        const today = israelToday();
        const TOTAL_QUESTIONS = 14;

        const recentResult = await pool.request()
            .input('username', sql.NVarChar, username)
            .query(`
                SELECT TOP 2 daily_question_index, is_complete, created_at
                FROM UserCreatureHistory 
                WHERE username = @username 
                ORDER BY created_at DESC
            `);

        const rows = recentResult.recordset;
        let newIndex;

        if (rows.length === 0) {
            newIndex = 0;
        } else if (rows.length === 1) {
            const isComplete = rows[0].is_complete === true || rows[0].is_complete === 1;
            newIndex = isComplete
                ? (rows[0].daily_question_index + 1) % TOTAL_QUESTIONS
                : (rows[0].daily_question_index ?? 0);
        } else {
            const latestIsComplete = rows[0].is_complete === true || rows[0].is_complete === 1;
            if (latestIsComplete) {
                // Already completed earlier — keep the same index (don't advance twice)
                newIndex = rows[0].daily_question_index ?? 0;
            } else {
                // First completion today — advance from the previous completed entry
                newIndex = ((rows[1].daily_question_index ?? -1) + 1) % TOTAL_QUESTIONS;
            }
        }

        await pool.request()
            .input('username', sql.NVarChar, username)
            .input('feeling', sql.Int, parseInt(feelingLevel) || null)
            .input('do', sql.NVarChar, Array.isArray(avatarDo) ? avatarDo.join(', ') : (avatarDo || ''))
            .input('need', sql.NVarChar, avatarNeed || '')
            .input('tells', sql.NVarChar, Array.isArray(avatarTells) ? avatarTells.join(', ') : (avatarTells || ''))
            .input('dailyAnswer', sql.NVarChar, dailyAnswer || '')
            .input('newIndex', sql.Int, newIndex)
            .input('today', sql.VarChar, today)
            .query(`
                UPDATE UserCreatureHistory 
                SET feeling_level = @feeling, avatar_do = @do, avatar_need = @need,
                    avatar_tells = @tells, daily_answer = @dailyAnswer, is_complete = 1,
                    daily_question_index = @newIndex
                WHERE username = @username AND ${IL_DATE('created_at')} = @today
            `);

        console.log(`✅ Avatar data updated for ${username}, new index: ${newIndex}`);
        res.json({ success: true });

    } catch (error) {
        console.error("❌ update-avatar-data failed:", error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Retrieves historical creature data between dates for journals or charts
app.get('/api/creature-summary/:username', async (req, res) => {
    const { username } = req.params;
    const { startDate, endDate } = req.query;
    let pool;

    try {
        pool = await getDbConnection();
        const request = pool.request();
        request.input('username', sql.NVarChar, username);

        // שליפת כל השדות כדי שתוכלי להציג גם גרף וגם פירוט טקסטואלי
        let query = `
            SELECT 
                image_url, 
                created_at, 
                sam_level, 
                arousal_level, 
                pain_level,
                energy_level, 
                feeling_level,
                avatar_do,
                avatar_need,
                avatar_tells,
                daily_answer,
                daily_question_index 
            FROM UserCreatureHistory 
            WHERE username = @username`;

        // לוגיקת תאריכים חכמה:
        if (startDate && endDate && startDate !== 'undefined' && endDate !== 'undefined') {
            const sDate = new Date(startDate);
            const eDate = new Date(endDate);
            // הגדרת סוף היום ל-23:59 כדי לא לפספס עדכונים מהערב
            eDate.setHours(23, 59, 59, 999);

            if (!isNaN(sDate) && !isNaN(eDate)) {
                query += ` AND created_at BETWEEN @start AND @end`;
                request.input('start', sql.DateTime, sDate);
                request.input('end', sql.DateTime, eDate);
            }
        } else {
            // ברירת מחדל: אם לא נבחרו תאריכים, מציגים את 7 הימים האחרונים
            query += ` AND created_at >= DATEADD(day, -7, GETDATE())`;
        }

        // סידור לפי תאריך עולה (מומלץ עבור גרפים של התקדמות)
        query += ` ORDER BY created_at ASC`;

        const result = await request.query(query);

        console.log(`📊 Found ${result.recordset.length} records for ${username}`);
        res.json({ success: true, history: result.recordset });

    } catch (error) {
        console.error("❌ SQL Summary Error:", error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Fetches the original Midjourney grid for a logged-in user.
app.get('/api/get-creature/:username', async (req, res) => {
    let pool;
    try {
        const { username } = req.params;
        pool = await getDbConnection();

        const result = await pool.request()
            .input('username', sql.NVarChar, username)
            .query(`
                SELECT b.image_url, b.selected_image_index 
                FROM [form2-Boggart] b
                JOIN [users] u ON b.[Number_tested] = u.Number_tested
                WHERE u.username = @username
            `);

        if (result.recordset.length > 0 && result.recordset[0].image_url) {
            res.status(200).json({
                success: true,
                image_url: result.recordset[0].image_url,
                selected_image_index: result.recordset[0].selected_image_index
            });
        } else {
            res.status(404).json({
                success: false,
                message: 'לא נמצאה תמונה ליצור זה'
            });
        }
    } catch (error) {
        console.error('❌ Error fetching creature:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/* System, Auth & Debug Endpoints */

// Connectivity test for the Azure SQL server.
app.get('/api/test-db', async (req, res) => {
    try {
        const pool = await getDbConnection();
        const result = await pool.request().query('SELECT COUNT(*) as count FROM [form1-Questionnaire]');

        res.json({
            message: 'Azure SQL connection successful!',
            recordsCount: result.recordset[0].count,
            success: true
        });
    } catch (error) {
        console.error('❌ Database test failed:', error.message);
        res.status(500).json({
            message: 'Azure SQL connection failed',
            error: error.message,
            success: false
        });
    }
});

// Basic server health check and status uptime.
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        database: process.env.DATABASE_URL ? 'Configured' : 'Not configured'
    });
});

// Basic server health check and status uptime.
app.get('/', (req, res) => {
    res.json({
        message: 'Terrific Forgiveness API is running with Azure SQL! 🚀',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        endpoints: [
            'POST /register', 'POST /login', 'GET /progress', 'POST /progress/:form',
            'POST /forgot-password', 'POST /reset-password',
            'POST /api/create-image',
            'GET /api/check-status/:requestId',
            'GET /api/test-db',
            'GET /health'
        ]
    });
});

process.on('SIGINT', async () => {
    console.log('🔌 Closing Azure SQL connections...');
    if (globalPool) await globalPool.close();
    process.exit(0);
});

// Generates a prompt for testing purposes without DB or AI overhead.
app.post('/generate-prompt-demo', (req, res) => {
    try {
        const { answers, intensity } = req.body;
        const prompt = generatePainDescription(answers, intensity || 5);
        res.status(200).json({ prompt, success: true });
    } catch (error) {
        res.status(500).json({ error: error.message, success: false });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🔑 Using TTAPI key: ${TTAPI_KEY.substring(0, 8)}...`);
    console.log(`🌐 TTAPI Base URL: ${TTAPI_BASE_URL}`);
    console.log(`🏥 Health check: http://localhost:${PORT}/health`);
    console.log(`🔍 Database test: http://localhost:${PORT}/api/test-db`);
});