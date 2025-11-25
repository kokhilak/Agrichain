const jwt = require('jsonwebtoken');
const secret = 'a79ae2a1e18af4e24ddac717';
const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2ODc3OWMxNGI3NDUzYWVkM2EyYmE0YzIiLCJpYXQiOjE3NTI2OTIzMTIsImV4cCI6MTc1Mjc3ODcxMn0._sECgaiVzqwd1OQtLoG28OyYFFbQ47Cgdwh_1WkwA2g';

// Comment out or fix this line:
// user : {name: "vinu reddy", email: "vinu@gmail.com", role: "transporter"}';

// If you meant to define a user object:
const user = { name: "vinu reddy", email: "vinu@gmail.com", role: "transporter" };

try {
    const decoded = jwt.verify(token, secret);
    console.log('Decoded:', decoded);
} catch (err) {
    console.error('Verification error:', err);
}