require('dotenv').config();
const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();

// Middleware to allow your frontend to talk to this backend
app.use(cors());
app.use(express.json());

// Initialize Razorpay with your environment variables
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_SECRET
});

// Configure the Email Sender (Nodemailer)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER, // Your Gmail address (set in Render)
        pass: process.env.EMAIL_APP_PASSWORD  // Your 16-character Google App Password
    }
});

// ==========================================
// ROUTE 1: CREATE THE PAYMENT ORDER
// ==========================================
app.post('/api/create-order', async (req, res) => {
    try {
        const options = {
            amount: req.body.amount * 100, // Razorpay calculates in paise (e.g., ₹199 * 100)
            currency: "INR",
            receipt: "rcpt_" + Math.random().toString(36).substring(7),
        };
        
        // Ask Razorpay to create an order ID securely on the backend
        const order = await razorpay.orders.create(options);
        res.status(200).json({ success: true, order });
        
    } catch (error) {
        console.error("Error creating order:", error);
        res.status(500).json({ success: false, message: "Server error creating order" });
    }
});

// ==========================================
// ROUTE 2: VERIFY PAYMENT & SEND EMAIL
// ==========================================
app.post('/api/verify-payment', async (req, res) => {
    const { 
        razorpay_order_id, 
        razorpay_payment_id, 
        razorpay_signature, 
        studentEmail, 
        studentName, 
        courseName 
    } = req.body;

    // 1. Cryptographic Security Check (Prevents Fake Payments)
    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
        .createHmac("sha256", process.env.RAZORPAY_SECRET)
        .update(sign.toString())
        .digest("hex");

    // 2. If the signature matches, the payment is real!
    if (razorpay_signature === expectedSign) {
        
        // Prepare the Welcome Email
        const mailOptions = {
            from: '"SRI Tech Education" <vaishnavi.palanisamy.embedded@gmail.com>',
            to: studentEmail,
            subject: `Course Unlocked: ${courseName} 🚀`,
            html: `
                <div style="font-family: 'Arial', sans-serif; padding: 30px; background-color: #f8fafc; color: #1e293b; max-width: 600px; margin: 0 auto; border-radius: 10px; border: 1px solid #e2e8f0;">
                    <h2 style="color: #0ea5e9; text-transform: uppercase; letter-spacing: 1px;">Payment Successful!</h2>
                    <p style="font-size: 16px;">Hi <b>${studentName}</b>,</p>
                    <p style="font-size: 16px; line-height: 1.5;">Welcome to <b>${courseName}</b>. Your enrollment is confirmed and your lifetime access is now active.</p>
                    
                    <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #cbd5e1;">
                        <p style="margin: 0; font-size: 14px; color: #64748b;">Transaction ID: <strong style="color: #0f172a;">${razorpay_payment_id}</strong></p>
                    </div>

                    <p style="font-size: 16px; line-height: 1.5;">You can download your PDF course materials directly from the success page you were redirected to.</p>
                    
                    <hr style="border: none; border-top: 1px solid #cbd5e1; margin: 30px 0;">
                    
                    <p style="font-size: 14px; color: #64748b; margin: 0;">Happy Learning,</p>
                    <p style="font-size: 16px; font-weight: bold; color: #0f172a; margin: 5px 0 0 0;">Vaishnavi | SRI Tech</p>
                </div>
            `
        };

        // Send the email
        transporter.sendMail(mailOptions, function(error, info){
            if (error) {
                console.error("Email delivery failed: ", error);
            } else {
                console.log('Welcome email sent successfully to: ' + studentEmail);
            }
        });

        // Tell the frontend that everything is verified so it can unlock the page
        res.status(200).json({ success: true, message: "Payment verified successfully." });
        
    } else {
        // Someone tried to fake a payment
        res.status(400).json({ success: false, message: "Invalid cryptographic signature." });
    }
});

// ==========================================
// START THE SERVER
// ==========================================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`✅ SRI Tech Backend is LIVE and listening on port ${PORT}`);
});