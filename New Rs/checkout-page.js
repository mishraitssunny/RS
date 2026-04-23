// Mobile Menu Toggle
function toggleMobileMenu() {
    const sidebar = document.getElementById('mobileSidebar');
    const overlay = document.getElementById('mobileMenuOverlay');

    if (sidebar && overlay) {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
        document.body.style.overflow = sidebar.classList.contains('active') ? 'hidden' : '';
    }
}

function calculateTotal() {
    // 'cart' is a global variable from cart.js
    return (window.cart || []).reduce((sum, item) => sum + (item.price * item.quantity), 0);
}

document.addEventListener('DOMContentLoaded', () => {
    const summaryList = document.getElementById('order-summary-list');

    // Function to initialize checkout UI
    function initCheckout() {
        // Ensure cart exists
        if (!window.cart) window.cart = [];

        if (window.cart.length === 0) {
            // Check localStorage directly with the CORRECT key pattern
            const userId = (typeof Auth !== 'undefined' && Auth.user) ? Auth.user.id : 'guest';
            const cartKey = `electronics_cart_${userId}`;
            const savedCart = localStorage.getItem(cartKey);

            if (!savedCart || JSON.parse(savedCart).length === 0) {
                console.log('Cart is empty, redirecting...');
                window.location.href = 'shop.html';
                return;
            } else {
                // If it exists in storage but not in window.cart yet, wait for cartLoaded or just load it
                window.cart = JSON.parse(savedCart);
            }
        }

        let summaryHtml = '';
        window.cart.forEach(item => {
            // Handle image - show placeholder if no image
            const imageUrl = item.image && !item.image.includes('<img') ? item.image : 'https://via.placeholder.com/80?text=Product';
            // Determine image source HTML
            let imgHTML;
            if (item.image && item.image.includes('<img')) {
                imgHTML = item.image; // Use as is if it's an img tag
            } else {
                imgHTML = `<img src="${imageUrl}" alt="${item.name}" style="width: 80px; height: 80px; object-fit: contain; background: #f1f5f9; padding: 8px; border-radius: 6px;">`;
            }

            summaryHtml += `
                <div class="summary-item-professional">
                    <div class="item-image-container">
                        ${imgHTML}
                    </div>
                    <div class="item-details-professional">
                        <div class="item-name-professional">${item.name}</div>
                        <div class="item-quantity-professional">Qty: ${item.quantity}</div>
                    </div>
                    <div class="item-price-professional">
                        <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 4px;">₹${item.price}</div>
                        <div style="font-weight: 700; color: var(--secondary); font-size: 1rem;">₹${(item.price * item.quantity).toFixed(2)}</div>
                    </div>
                </div>
            `;
        });

        summaryHtml += `
            <div class="summary-total-professional">
                <div style="display: flex; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid #e5e7eb;">
                    <span>Subtotal</span>
                    <span>₹${calculateTotal().toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 8px 0; color: var(--text-secondary); font-size: 0.9rem;">
                    <span>Delivery Charges</span>
                    <span>FREE</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 12px 0; border-top: 2px solid var(--primary); margin-top: 12px; font-size: 1.2rem; font-weight: 700; color: var(--primary);">
                    <span>Order Total</span>
                    <span>₹${calculateTotal().toFixed(2)}</span>
                </div>
            </div>
        `;

        summaryList.innerHTML = summaryHtml;
        updateCartIcon();
    }

    // Wait for cart to be loaded with user context
    document.addEventListener('cartLoaded', () => {
        initCheckout();
    });

    // Fallback: If cart is already loaded or no auth change happens
    setTimeout(() => {
        if (summaryList.innerHTML === '') {
            initCheckout();
        }
    }, 1000);

    // Handle Form Submit
    const form = document.getElementById('checkout-form');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            // Validate all inputs
            const name = document.getElementById('name').value.trim();
            const phone = document.getElementById('phone').value.trim();
            const email = document.getElementById('email').value.trim();
            const lane = document.getElementById('lane').value.trim();
            const area = document.getElementById('area').value.trim();
            const pincode = document.getElementById('pincode').value.trim();
            const city = document.getElementById('city').value.trim();

            if (!name || !phone || !email || !lane || !area || !pincode || !city) {
                alert('Please fill in all address fields');
                return;
            }

            // Validate phone format (10 digits)
            if (!/^[0-9]{10}$/.test(phone)) {
                alert('Please enter a valid 10-digit phone number');
                return;
            }

            // Validate PIN code (6 digits)
            if (!/^[0-9]{6}$/.test(pincode)) {
                alert('Please enter a valid 6-digit PIN code');
                return;
            }

            // Validate email format
            const emailRegex = /^\S+@\S+\.\S+$/;
            if (!emailRegex.test(email)) {
                alert('Please enter a valid email address');
                return;
            }

            // Construct full address
            const fullAddress = `${lane}, ${area}, ${city} - ${pincode}`;

            const formData = {
                name: name,
                phone: phone,
                email: email,
                address: fullAddress
            };

            // Call processOrder from order-handler.js
            if (typeof processOrder === 'function') {
                processOrder(formData);
            } else {
                console.error('processOrder function not found in order-handler.js');
                alert('System Error: Cannot process order. Please check console.');
            }
        });
    }
});

async function processOrder(formData) {
    // 'cart' is a global variable from cart.js

    try {
        showLoadingSpinner('Processing your order...');

        // Check for user session
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            alert('Please log in to place an order.');
            window.location.href = 'login.html';
            return;
        }

        // ⚠️ PREVENT ADMIN FROM PLACING ORDERS
        if (user.email === 'sunny@gmail.com') {
            alert('❌ Admin accounts cannot place orders.\n\nPlease log out and log in with a customer account to place an order.');
            window.location.href = 'index.html';
            return;
        }

        const orderData = {
            orderId: `ORD-${Date.now()}`,
            customerName: formData.name,
            customerPhone: formData.phone,
            customerEmail: formData.email,
            accountEmail: user.email, // Store actual account email
            customerAddress: formData.address,
            items: cart,
            totalAmount: calculateTotal(),
            paymentMethod: 'COD'
        };

        // Save order to Supabase
        const { data, error } = await supabase.from('orders').insert([{
            user_id: user.id, // Added user_id
            customer_name: orderData.customerName,
            customer_phone: orderData.customerPhone,
            customer_email: orderData.customerEmail,
            account_email: orderData.accountEmail, // Store the actual authenticated user's email
            customer_address: orderData.customerAddress,
            items: JSON.stringify(orderData.items),
            total_amount: orderData.totalAmount,
            payment_method: 'COD',
            status: 'pending',
            order_id: orderData.orderId,
            created_at: new Date().toISOString()
        }]);

        if (error) throw error;

        // Generate PDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(20);
        doc.text('RS PROJECTS', 20, 20);
        doc.setFontSize(12);
        doc.text('Order Invoice', 20, 30);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(`Order ID: ${orderData.orderId}`, 20, 45);
        doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, 52);
        doc.text(`Customer: ${orderData.customerName}`, 20, 65);
        doc.text(`Phone: ${orderData.customerPhone}`, 20, 72);
        doc.text(`Address: ${orderData.customerAddress}`, 20, 79);

        doc.setFont('helvetica', 'bold');
        doc.text('Products:', 20, 95);

        let yPosition = 105;
        let totalAmount = 0;
        cart.forEach((item, index) => {
            const subtotal = item.price * item.quantity;
            totalAmount += subtotal;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.text(`${index + 1}. ${item.name}`, 20, yPosition);
            doc.text(`Qty: ${item.quantity}`, 80, yPosition);
            doc.text(`₹${subtotal}`, 130, yPosition);
            yPosition += 8;
        });

        doc.setFont('helvetica', 'bold');
        doc.text(`Total: ₹${totalAmount}`, 130, yPosition + 5);
        doc.text('Payment: Cash on Delivery', 20, yPosition + 15);

        // Convert PDF to blob
        const pdfBlob = doc.output('blob');
        const fileName = `order-${orderData.orderId}.pdf`;

        // Upload PDF to Supabase Storage
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('product-images')
            .upload(`orders/${fileName}`, pdfBlob, {
                contentType: 'application/pdf',
                upsert: false
            });

        if (uploadError) throw uploadError;

        // Get public URL of uploaded PDF
        const { data: urlData } = supabase.storage
            .from('product-images')
            .getPublicUrl(`orders/${fileName}`);

        const pdfUrl = urlData.publicUrl;

        // Clear loading spinner
        document.querySelector('.loading-spinner')?.remove();

        // Clear cart
        cart = [];
        saveCart();

        // Prepare order data for success page
        const orderDataForPage = {
            orderId: orderData.orderId,
            createdAt: new Date().toISOString(),
            customerName: orderData.customerName,
            customerPhone: orderData.customerPhone,
            customerAddress: orderData.customerAddress,
            items: orderData.items,
            totalAmount: orderData.totalAmount
        };

        // Redirect to success page with order details
        const encodedOrderData = encodeURIComponent(JSON.stringify(orderDataForPage));
        window.location.href = `order-success.html?order=${encodedOrderData}`;

    } catch (err) {
        document.querySelector('.loading-spinner')?.remove();
        alert('❌ Error placing order: ' + err.message);
        console.error(err);
    }
}

function showLoadingSpinner(message = 'Processing...') {
    const spinner = document.createElement('div');
    spinner.className = 'loading-spinner';
    spinner.innerHTML = `
        <div class="spinner-content">
            <i class="fas fa-spinner fa-spin"></i>
            <p>${message}</p>
        </div>
    `;
    spinner.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
    `;
    document.body.appendChild(spinner);
}
