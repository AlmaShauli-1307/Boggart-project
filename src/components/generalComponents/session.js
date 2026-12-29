// The logged-in participant and saving progress page by page.
//
// After "create account" or "log in" the server returns a token; it is kept
// in sessionStorage (this browser tab only) together with the user details,
// under the same 'user' key the diary pages already read.
// The answers themselves are NOT kept in the browser: every page is saved on
// the server, and the server sends them back when the participant returns.

import { useCallback, useRef } from 'react';
import { postWithRetry } from './submitForm';

const API_BASE_URL = process.env.REACT_APP_API_URL;
const KEY = 'user';

export const getUser = () => {
    try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch (e) { return null; }
};
export const setUser = (user, token) => {
    sessionStorage.setItem(KEY, JSON.stringify({ ...user, token: token || getUser()?.token }));
};
export const clearUser = () => sessionStorage.removeItem(KEY);
export const isLoggedIn = () => !!getUser()?.token;

export const authHeaders = () => {
    const token = getUser()?.token;
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// POST with the login token; retries on connection / server errors
export const apiPost = (path, body, options = {}) =>
    postWithRetry(`${API_BASE_URL}${path}`, body, { ...options, headers: { ...authHeaders(), ...(options.headers || {}) } });

// Where the participant stands: which part, and the saved answers of each part.
// Returns null when not logged in or when the server cannot be reached.
export async function fetchProgress() {
    if (!isLoggedIn()) return null;
    try {
        const response = await fetch(`${API_BASE_URL}/progress`, { headers: authHeaders() });
        if (response.status === 401) { clearUser(); return null; }
        const data = await response.json();
        return data.success ? data : null;
    } catch (e) {
        console.error('❌ Could not load progress:', e);
        return null;
    }
}

// Saves the answers of one questionnaire after each page.
// Saves are sent one after another (never out of order), in the background;
// the final save (done: true) is awaited by the page and retried.
export function useProgressSaver(form) {
    const queue = useRef(Promise.resolve());

    const save = useCallback(({ answers, page, sub = 0, qid = null, done = false }) => {
        const run = () => apiPost(`/progress/${form}`, { answers, page, sub, qid, done },
            done ? {} : { attempts: 2, timeoutMs: 30000 });
        const result = queue.current.then(run, run);
        // a failed background save does not stop the next one
        queue.current = result.catch(e => console.warn(`⚠️ Saving ${form} page ${page} failed:`, e.message));
        return result;
    }, [form]);

    return save;
}
