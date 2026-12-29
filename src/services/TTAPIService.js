// src/services/TTAPIService.js
const API_BASE_URL = process.env.REACT_APP_API_URL;
const TTAPI_ENDPOINT = `${API_BASE_URL}/api`;

class TTAPIService {
    constructor() {
        this.baseURL = TTAPI_ENDPOINT;
    }

    /**
     * פונקציה שממתינה לתמונה עד שהיא מוכנה או עד timeout
     * @param {String} requestId - מזהה הבקשה
     * @param {Number} maxAttempts - מספר נסיונות מקסימלי (ברירת מחדל: 30)
     * @param {Number} interval - מרווח זמן בין בדיקות במילישניות (ברירת מחדל: 5000 - 5 שניות)
     * @returns {Promise<String>} - מחזיר את כתובת ה-URL של התמונה כשהיא מוכנה
     */

    async waitForImageByFormId(form1Id, maxAttempts = 30, interval = 5000) {
        return new Promise((resolve, reject) => {
            let attempts = 0;

            const checkStatus = async () => {
                try {
                    attempts++;
                    console.log(`🔍 Checking image status for form ${form1Id} (attempt ${attempts}/${maxAttempts})...`);
                    const statusResponse = await fetch(`${this.baseURL}/image-status-by-form/${form1Id}`);
                    const data = await statusResponse.json();

                    if (data.status === 'completed') {
                        console.log('✅ Image is ready!', data.imageUrl);
                        resolve(data.imageUrl);
                        return;
                    } else if (data.status === 'failed') {
                        reject(new Error('Image generation failed'));
                        return;
                    } else if (data.status === 'not_found') {
                        reject(new Error('No image found for this form'));
                        return;
                    } else if (attempts >= maxAttempts) {
                        reject(new Error('Max attempts reached waiting for image'));
                        return;
                    }

                    console.log(`⏳ Still processing... (${data.status})`);
                    setTimeout(checkStatus, interval);
                } catch (error) {
                    console.error('❌ Error in status check:', error);
                    reject(error);
                }
            };

            checkStatus();
        });
    }
}
export default new TTAPIService();