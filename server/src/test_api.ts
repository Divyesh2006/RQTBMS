
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

async function test() {
    try {
        console.log('--- Attempting Login ---');
        const loginResponse = await axios.post(`${API_URL}/auth/login`, {
            email: 'owner_small_bistro@test.com',
            password: 'Password123!'
        });

        const { accessToken, user } = loginResponse.data.data;
        console.log(`Login Successful. User: ${user.email}, Role: ${user.role}`);

        if (!user.restaurants || user.restaurants.length === 0) {
            console.error('❌ Error: User has no restaurants assigned!');
            return;
        }

        const restaurantId = user.restaurants[0].id;
        console.log(`Target Restaurant ID: ${restaurantId}`);

        console.log(`\n--- Fetching Stats for ${restaurantId} ---`);
        const statsResponse = await axios.get(`${API_URL}/restaurant/${restaurantId}/stats`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        console.log('Stats Response:', JSON.stringify(statsResponse.data, null, 2));

        console.log(`\n--- Fetching Menu for ${restaurantId} ---`);
        const menuResponse = await axios.get(`${API_URL}/restaurant/${restaurantId}/menu`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        console.log('Menu Response length:', menuResponse.data.data.length);

        console.log(`\n--- Fetching Analytics for ${restaurantId} ---`);
        const analyticsResponse = await axios.get(`${API_URL}/restaurant/${restaurantId}/analytics`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        console.log('Analytics Response:', JSON.stringify(analyticsResponse.data, null, 2));

    } catch (error: any) {
        if (error.response) {
            console.error('❌ API Error:', error.response.status, error.response.data);
        } else {
            console.error('❌ Error:', error.message);
        }
    }
}

test();
