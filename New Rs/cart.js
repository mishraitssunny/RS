// Cart Logic
let cart = [];

function getCartKey() {
    // Check if Auth.user exists (from auth.js)
    const userId = (typeof Auth !== 'undefined' && Auth.user) ? Auth.user.id : 'guest';
    return `electronics_cart_${userId}`;
}

function loadCart() {
    const key = getCartKey();
    cart = JSON.parse(localStorage.getItem(key)) || [];

    // If we just logged in, we might want to merge guest items
    // This is handled by calling mergeGuestCart(userId) from auth.js

    updateCartIcon();
    window.cart = cart; // Expose globally for other scripts
    if (typeof updateCartUI === 'function') updateCartUI();
    if (typeof updateDrawerUI === 'function') updateDrawerUI();

    // Notify other scripts that the cart is loaded
    document.dispatchEvent(new CustomEvent('cartLoaded', { detail: { cart } }));
}

function mergeGuestCart() {
    if (!Auth.user) return; // Must be logged in

    const guestKey = 'electronics_cart_guest';
    const guestCart = JSON.parse(localStorage.getItem(guestKey)) || [];

    if (guestCart.length === 0) return;

    // Merge guestCart into current user cart
    guestCart.forEach(guestItem => {
        const existingItem = cart.find(item => item.id === guestItem.id);
        if (existingItem) {
            existingItem.quantity += guestItem.quantity;
        } else {
            cart.push(guestItem);
        }
    });

    // Save merged cart
    saveCart();

    // Clear guest cart
    localStorage.removeItem(guestKey);

    console.log('Guest cart merged into user cart');
}

function saveCart() {
    localStorage.setItem(getCartKey(), JSON.stringify(cart));
    updateCartIcon();
    if (typeof updateDrawerUI === 'function') updateDrawerUI();
}

// New function to add product from button with data attributes
function addProductToCart(button) {
    // Check if user is logged in
    if (typeof Auth === 'undefined' || !Auth.user) {
        alert('Please log in to add items to cart.');
        window.location.href = 'login.html';
        return;
    }

    const productId = button.getAttribute('data-product-id');
    const name = button.getAttribute('data-product-name');
    const price = parseFloat(button.getAttribute('data-product-price'));
    const image = button.getAttribute('data-product-image');

    addToCart(productId, name, price, image);
}

function addToCart(productId, name, price, image) {
    const existingItem = cart.find(item => item.id === productId);

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({
            id: productId,
            name: name,
            price: price,
            image: image,
            quantity: 1
        });
    }

    saveCart();

    // Add bump animation to icon
    const cartCounts = document.querySelectorAll('.cart-count');
    cartCounts.forEach(count => {
        count.classList.remove('bump');
        void count.offsetWidth; // trigger reflow
        count.classList.add('bump');
    });

    // Show Toast Notification instead of opening drawer
    showToast(`${name} added to cart!`);

    // Optional: still update drawer UI in background so it's ready
    if (typeof updateDrawerUI === 'function') updateDrawerUI();
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    if (typeof updateCartUI === 'function') updateCartUI();
    if (typeof updateDrawerUI === 'function') updateDrawerUI();
}

function increaseQty(productId) {
    const item = cart.find(item => item.id === productId);
    if (item) {
        item.quantity += 1;
        saveCart();
        if (typeof updateCartUI === 'function') updateCartUI();
        if (typeof updateDrawerUI === 'function') updateDrawerUI();
    }
}

function decreaseQty(productId) {
    const item = cart.find(item => item.id === productId);
    if (item && item.quantity > 1) {
        item.quantity -= 1;
        saveCart();
        if (typeof updateCartUI === 'function') updateCartUI();
        if (typeof updateDrawerUI === 'function') updateDrawerUI();
    }
}

function calculateTotal() {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
}

function updateCartIcon() {
    const cartCounts = document.querySelectorAll('.cart-count');
    const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
    cartCounts.forEach(count => {
        count.textContent = totalItems;
    });
}

// Drawer Functions
function toggleDrawer(open) {
    const drawer = document.getElementById('cart-drawer');
    const overlay = document.getElementById('cart-overlay');
    if (drawer && overlay) {
        if (open) {
            drawer.classList.add('active');
            overlay.classList.add('active');
            updateDrawerUI();
        } else {
            drawer.classList.remove('active');
            overlay.classList.remove('active');
        }
    }
}

function updateDrawerUI() {
    const itemsContainer = document.getElementById('drawer-items');
    const totalElement = document.getElementById('drawer-total-price');

    if (!itemsContainer) return;

    if (cart.length === 0) {
        itemsContainer.innerHTML = `
            <div style="text-align:center; color:var(--text-secondary); margin-top:3rem;">
                <i class="fa-solid fa-cart-shopping" style="font-size:3rem; margin-bottom:1rem; opacity:0.2;"></i>
                <p>Your cart is empty.</p>
            </div>
        `;
        if (totalElement) totalElement.textContent = '₹0';
        return;
    }

    itemsContainer.innerHTML = cart.map(item => {
        // Handle image - show proper img tag
        let imageHTML = '<div style="width: 100%; height: 100%; background: #f1f5f9; display: flex; align-items: center; justify-content: center;"><i class="fa-solid fa-image" style="font-size: 2rem; color: #cbd5e1;"></i></div>';

        if (item.image && item.image.trim()) {
            if (!item.image.includes('<img')) {
                // It's just a URL
                imageHTML = `<img src="${item.image}" alt="${item.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 6px;">`;
            } else {
                // It's already HTML
                imageHTML = item.image;
            }
        }

        return `
        <div class="drawer-product">
            <div class="drawer-product-img">${imageHTML}</div>
            <div class="drawer-product-info">
                <div class="drawer-product-name">${item.name}</div>
                <div style="color:var(--secondary); font-weight:600;">₹${item.price}</div>
                <div class="drawer-qty-controls">
                    <button class="drawer-qty-btn" onclick="decreaseQty('${item.id}')">-</button>
                    <span style="font-size:0.9rem; font-weight:600;">${item.quantity}</span>
                    <button class="drawer-qty-btn" onclick="increaseQty('${item.id}')">+</button>
                    <button onclick="removeFromCart('${item.id}')" style="margin-left:auto; background:none; border:none; color:#ef4444; cursor:pointer; font-size:1rem;"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </div>
        </div>
    `}).join('');

    if (totalElement) totalElement.textContent = `₹${calculateTotal()}`;
}

// Initialize on Load
document.addEventListener('DOMContentLoaded', () => {
    loadCart();

    // Inject Drawer HTML if not present
    if (!document.getElementById('cart-drawer')) {
        const drawerHtml = `
            <div class="cart-overlay" id="cart-overlay" onclick="toggleDrawer(false)"></div>
            <div class="cart-drawer" id="cart-drawer">
                <div class="cart-drawer-header">
                    <h3 style="display:flex; align-items:center; gap:0.75rem;"><i class="fa-solid fa-cart-shopping"></i> Your Cart</h3>
                    <i class="fa-solid fa-xmark close-drawer" onclick="toggleDrawer(false)"></i>
                </div>
                <div class="drawer-items" id="drawer-items"></div>
                <div class="drawer-footer">
                    <div class="drawer-total">
                        <span>Total:</span>
                        <span id="drawer-total-price">₹0</span>
                    </div>
                    <a href="cart.html" class="btn btn-outline" style="width:100%; margin-bottom:0.75rem; border-color:var(--primary); color:var(--primary);">View Full Cart</a>
                    <a href="checkout.html" class="btn btn-primary" style="width:100%;">Checkout Now</a>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', drawerHtml);
    }

    // Attach click listener to existing cart icons
    document.querySelectorAll('.cart-icon').forEach(icon => {
        icon.onclick = (e) => {
            e.preventDefault();
            toggleDrawer(true);
        };
    });
});

// Mobile Menu Toggle (Consistency fix for some pages)
function toggleMobileMenu() {
    const sidebar = document.getElementById('mobileSidebar');
    const overlay = document.getElementById('mobileMenuOverlay');

    if (sidebar && overlay) {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
        document.body.style.overflow = sidebar.classList.contains('active') ? 'hidden' : '';
    }
}

// Toast Notification Function
function showToast(message) {
    // Determine icon based on message content (simple heuristic)
    let icon = 'fa-check-circle';
    if (message.toLowerCase().includes('error') || message.toLowerCase().includes('failed')) {
        icon = 'fa-exclamation-circle';
    }

    // Remove existing toast if any
    const existingToast = document.querySelector('.toast-notification');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;

    document.body.appendChild(toast);

    // Trigger animation
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);

    // Remove after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}
