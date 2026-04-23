// Order Handler - Process orders and send WhatsApp notifications

// Generate PDF with order details
function generateOrderPDF(orderData) {
    // Check if jsPDF is loaded
    if (typeof jsPDF === 'undefined') {
        console.error('jsPDF library not loaded. Please include jsPDF in your HTML.');
        throw new Error('PDF generation library not available');
    }
    const doc = new jsPDF();

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('RS PROJECTS', 20, 20);
    doc.setFontSize(12);
    doc.text('Order Invoice', 20, 30);

    // Order Details
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Order ID: ${orderData.orderId}`, 20, 45);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, 52);
    doc.text(`Time: ${new Date().toLocaleTimeString()}`, 20, 59);

    // Customer Details
    doc.setFont('helvetica', 'bold');
    doc.text('Customer Details:', 20, 75);
    doc.setFont('helvetica', 'normal');
    doc.text(`Name: ${orderData.customerName}`, 20, 82);
    doc.text(`Phone: ${orderData.customerPhone}`, 20, 89);
    doc.text(`Email: ${orderData.customerEmail}`, 20, 96);
    doc.text(`Address: ${orderData.customerAddress}`, 20, 103);

    // Products Table
    doc.setFont('helvetica', 'bold');
    doc.text('Products Ordered:', 20, 120);

    let yPosition = 130;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);

    let totalAmount = 0;
    orderData.items.forEach((item, index) => {
        const subtotal = item.price * item.quantity;
        totalAmount += subtotal;

        doc.text(`${index + 1}. ${item.name}`, 20, yPosition);
        doc.text(`Qty: ${item.quantity}`, 80, yPosition);
        doc.text(`Price: ₹${item.price}`, 100, yPosition);
        doc.text(`Subtotal: ₹${subtotal}`, 130, yPosition);
        yPosition += 10;
    });

    // Total
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Total Amount: ₹${totalAmount}`, 130, yPosition + 10);

    // Payment Method
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Payment Method: ${orderData.paymentMethod || 'Cash on Delivery'}`, 20, yPosition + 20);

    // Footer
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.text('Thank you for your order!', 20, yPosition + 40);

    return doc;
}

// Create order in Supabase
async function createOrder(orderData) {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        // Require user to be authenticated for orders
        if (!user) {
            throw new Error('You must be logged in to place an order. Please log in first.');
        }
        
        const userId = user.id;

        const { data, error } = await supabase.from('orders').insert([{
            user_id: userId,
            customer_name: orderData.customerName,
            customer_phone: orderData.customerPhone,
            customer_email: orderData.customerEmail,
            customer_address: orderData.customerAddress,
            items: JSON.stringify(orderData.items),
            total_amount: orderData.totalAmount,
            payment_method: orderData.paymentMethod || 'COD',
            status: 'pending',
            created_at: new Date().toISOString()
        }]);

        if (error) throw error;

        return data[0];
    } catch (err) {
        console.error('Order creation error:', err);
        throw err;
    }
}

// Send WhatsApp message to owner
// ⚠️ SECURITY WARNING: DO NOT expose Twilio credentials in client-side code!
// Current implementation is INSECURE and exposes credentials to users.
// RECOMMENDED: Create a backend API endpoint to handle WhatsApp notifications.
// Move TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_NUMBER to backend environment variables.
// The frontend should call your backend API which will securely send WhatsApp messages.
async function sendWhatsAppNotification(orderData) {
    try {
        // ⚠️ SECURITY ISSUE: Never put API credentials in frontend code
        // This is a TEMPORARY implementation - MUST be moved to backend!
        
        // TODO: Replace with backend API call:
        // const response = await fetch('/api/send-whatsapp', {
        //     method: 'POST',
        //     headers: { 'Content-Type': 'application/json' },
        //     body: JSON.stringify({ orderData })
        // });
        
        console.warn('⚠️ WhatsApp notification would be sent here. Please implement backend API for security.');

        // Prepare message
        const itemsList = orderData.items
            .map(item => `${item.name} (Qty: ${item.quantity}) - ₹${item.price * item.quantity}`)
            .join('\n');

        const message = `
🎉 NEW ORDER RECEIVED! 🎉

Order ID: ${orderData.orderId}
Customer: ${orderData.customerName}
Phone: ${orderData.customerPhone}
Email: ${orderData.customerEmail}

📦 Items:
${itemsList}

💰 Total: ₹${orderData.totalAmount}

📍 Delivery Address:
${orderData.customerAddress}

Payment Method: ${orderData.paymentMethod || 'COD'}

Please process this order ASAP!
        `;

        // Send via Twilio WhatsApp API
        const response = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({
                    'From': TWILIO_WHATSAPP_NUMBER,
                    'To': OWNER_WHATSAPP_NUMBER,
                    'Body': message
                })
            }
        );

        if (!response.ok) {
            throw new Error(`WhatsApp API error: ${response.statusText}`);
        }

        console.log('WhatsApp notification sent successfully');
        return true;
    } catch (err) {
        console.error('WhatsApp notification error:', err);
        // Don't throw - allow order to complete even if WhatsApp fails
        return false;
    }
}

// Main function to place order
async function placeOrder(cartItems, customerDetails) {
    try {
        // Show loading
        showLoadingSpinner(true);

        // Prepare order data
        const orderData = {
            orderId: `ORD-${Date.now()}`,
            customerName: customerDetails.name,
            customerPhone: customerDetails.phone,
            customerEmail: customerDetails.email,
            customerAddress: customerDetails.address,
            items: cartItems,
            totalAmount: cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0),
            paymentMethod: customerDetails.paymentMethod
        };

        // Create order in database
        const createdOrder = await createOrder(orderData);
        console.log('Order created:', createdOrder);

        // Send WhatsApp notification to owner
        await sendWhatsAppNotification(orderData);

        // Generate PDF
        const pdf = generateOrderPDF(orderData);

        // Download PDF to customer
        pdf.save(`order-${orderData.orderId}.pdf`);

        // Show success message
        showLoadingSpinner(false);
        showSuccessMessage(`Order placed successfully! Order ID: ${orderData.orderId}`);

        // Clear cart
        if (typeof saveCart === 'function') {
            cart = [];
            saveCart();
        } else if (typeof getCartKey === 'function') {
            localStorage.removeItem(getCartKey());
        } else {
            localStorage.removeItem('electronics_cart');
        }

        // Redirect to orders page after 2 seconds
        setTimeout(() => {
            window.location.href = 'orders.html';
        }, 2000);

        return orderData;
    } catch (err) {
        showLoadingSpinner(false);
        showErrorMessage('Failed to place order: ' + err.message);
        console.error(err);
    }
}

// Helper functions for UI feedback
function showLoadingSpinner(show) {
    const spinner = document.getElementById('loading-spinner') || createLoadingSpinner();
    spinner.style.display = show ? 'block' : 'none';
}

function createLoadingSpinner() {
    const spinner = document.createElement('div');
    spinner.id = 'loading-spinner';
    spinner.innerHTML = `
        <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); 
                    background: white; padding: 2rem; border-radius: 12px; 
                    box-shadow: 0 10px 40px rgba(0,0,0,0.2); z-index: 9999; text-align: center;">
            <i class="fa-solid fa-spinner fa-spin" style="font-size: 2rem; color: var(--primary); margin-bottom: 1rem;"></i>
            <p style="color: var(--text-primary); font-weight: 600;">Processing your order...</p>
        </div>
    `;
    document.body.appendChild(spinner);
    return spinner;
}

function showSuccessMessage(message) {
    alert(message); // You can replace with a better toast notification
}

function showErrorMessage(message) {
    alert(message); // You can replace with a better toast notification
}
