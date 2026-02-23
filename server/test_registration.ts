
import fetch from 'node-fetch';

async function main() {
    try {
        console.log('Testing registration endpoint...');
        const response = await fetch('http://localhost:3001/api/auth/register/customer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'API Test User',
                email: 'apitest@example.com',
                password: 'Password123!',
                phone: '9876543210'
            })
        });

        const data = await response.json();
        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Fetch Error:', error);
    }
}

main();
