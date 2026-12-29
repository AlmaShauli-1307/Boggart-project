const { BlobServiceClient, generateBlobSASQueryParameters, BlobSASPermissions } = require('@azure/storage-blob');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME;

if (!connectionString || !containerName) {
    console.error('Azure Storage configuration missing in environment variables');
}

const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
const containerClient = blobServiceClient.getContainerClient(containerName);

/**
 * Uploads a picture given as base64 (data:image/...) — the pain-diary picture
 * of the day is uploaded this way (via uploadImageFromUrl).
 * fileName: e.g. "alma_2026-12-30.png"; without one a random name is used.
 */
async function uploadImageBuffer(dataString, fileName = null) {
    try {
        const matches = dataString.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        let buffer;
        let contentType;

        if (matches) {
            contentType = matches[1];
            buffer = Buffer.from(matches[2], 'base64');
        } else {
            // already a Buffer
            buffer = dataString;
            contentType = 'image/png';
        }

        const blobName = fileName || `weather-${uuidv4()}.png`;
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        await blockBlobClient.uploadData(buffer, {
            blobHTTPHeaders: { blobContentType: contentType }
        });

        return await generateSasUrl(blobName);
    } catch (error) {
        console.error('Error uploading buffer to Azure:', error.message);
        throw error;
    }
}

/**
 * מוריד תמונה מ-URL ומעלה אותה ל-Azure (הפונקציה המקורית שלך)
 */
async function uploadImageFromUrl(imageUrl, originalFilename = null) {
    try {
        if (imageUrl.startsWith('data:image')) {
            // the file name the caller chose (was ignored before, so every diary
            // picture was saved as "weather-user-<random>.png")
            return await uploadImageBuffer(imageUrl, originalFilename);
        }

        const imageBuffer = await fetchImageBufferWithRetry(imageUrl);
        const fileExtension = imageUrl.split('.').pop().split('?')[0] || 'png';
        const blobName = originalFilename || `${uuidv4()}.${fileExtension}`;

        const blockBlobClient = containerClient.getBlockBlobClient(blobName);
        await blockBlobClient.uploadData(imageBuffer, {
            blobHTTPHeaders: { blobContentType: `image/${fileExtension}` }
        });

        return await generateSasUrl(blobName);
    } catch (error) {
        console.error('Error uploading image from URL:', error.message);
        throw error;
    }
}

async function fetchImageBufferWithRetry(imageUrl, maxRetries = 3) {
    const browserHeaders = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.midjourney.com/'
    };

    let lastError;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const response = await axios.get(imageUrl, {
                responseType: 'arraybuffer',
                headers: browserHeaders,
                timeout: 15000
            });
            return Buffer.from(response.data);
        } catch (err) {
            lastError = err;
            console.warn(`⚠️ Image fetch attempt ${attempt}/${maxRetries} failed: ${err.message}`);
            if (attempt < maxRetries) {
                await new Promise(r => setTimeout(r, 2000 * attempt));
            }
        }
    }
    throw lastError;
}

async function generateSasUrl(blobName) {
    try {
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);
        const expiresOn = new Date();
        expiresOn.setFullYear(expiresOn.getFullYear() + 10);

        const sasToken = generateBlobSASQueryParameters({
            containerName: containerName,
            blobName: blobName,
            permissions: BlobSASPermissions.parse("r"),
            expiresOn: expiresOn,
        }, blobServiceClient.credential).toString();

        return `${blockBlobClient.url}?${sasToken}`;
    } catch (error) {
        throw error;
    }
}

/**
 * How much the images take: total size and number of files in the container
 * (for the admin page). Remembered for 10 minutes, since listing every file
 * takes a moment when there are many.
 */
let usageCache = null;
async function getStorageUsage() {
    if (usageCache && Date.now() - usageCache.at < 10 * 60 * 1000) return usageCache.value;
    let bytes = 0;
    let count = 0;
    let boggarts = 0;
    let diary = 0;
    for await (const blob of containerClient.listBlobsFlat()) {
        bytes += blob.properties.contentLength || 0;
        count += 1;
        // diary pictures: <username>_<YYYY-MM-DD>.png (older ones weather-...png); Boggarts: a random name
        if (/^weather-|_\d{4}-\d{2}-\d{2}\.png$/.test(blob.name)) diary += 1; else boggarts += 1;
    }
    const value = { bytes, count, boggarts, diary };
    usageCache = { at: Date.now(), value };
    return value;
}

async function deleteImageFromAzure(blobUrl) {
    try {
        const urlParts = blobUrl.split('/');
        const blobName = urlParts[urlParts.length - 1].split('?')[0];
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);
        await blockBlobClient.delete();
    } catch (error) {
        throw error;
    }
}

module.exports = {
    uploadImageFromUrl,
    uploadImageBuffer,
    deleteImageFromAzure,
    generateSasUrl,
    getStorageUsage,
};