// Sends a questionnaire to the server without ever losing the answers.
//
// - Waits up to TIMEOUT_MS for each try (the database can take a while to
//   wake up after a quiet period).
// - Retries automatically on a network error or a server error (5xx),
//   with a short pause in between.
// - Does NOT retry when the server rejected the data (4xx, e.g. username
//   taken): the caller shows that message.
// The caller keeps the answers in memory and stays on the page on failure,
// so the participant can simply press "Submit" again.

const TIMEOUT_MS = 70000;
const ATTEMPTS = 3;

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export async function postWithRetry(url, body, { attempts = ATTEMPTS, timeoutMs = TIMEOUT_MS, headers = {} } = {}) {
    let lastError = null;

    for (let attempt = 1; attempt <= attempts; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...headers },
                body: JSON.stringify(body),
                signal: controller.signal,
            });
            clearTimeout(timer);

            let data = {};
            try { data = await response.json(); } catch (e) { /* empty or non-JSON body */ }

            if (response.ok) return { ok: true, status: response.status, data };
            if (response.status < 500) return { ok: false, status: response.status, data };

            lastError = new Error(data.message || `Server error ${response.status}`);
            lastError.code = data.errorCode || `HTTP_${response.status}`;
        } catch (error) {
            clearTimeout(timer);
            lastError = error;
            lastError.code = error.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK';
        }

        console.warn(`⚠️ ${url} — attempt ${attempt}/${attempts} failed:`, lastError.message);
        if (attempt < attempts) await wait(3000 * attempt);
    }

    throw lastError;
}
