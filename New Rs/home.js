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

// Load Categories Dynamically
function displayCategoriesFromProducts() {
    const grid = document.getElementById('home-categories-grid');
    if (!grid) return;

    // Use categories already fetched by products.js from Supabase
    let cats = (typeof categories !== 'undefined' && categories) ? categories : window.categories;
    let prods = (typeof products !== 'undefined' && products) ? products : window.products;

    // Fallback: If categories table is empty but we have products, extract unique categories
    if ((!cats || cats.length === 0) && prods && prods.length > 0) {
        console.log("Categories table empty, extracting from products...");
        const uniqueCatNames = [...new Set(prods.map(p => p.category).filter(Boolean))];
        cats = uniqueCatNames.map(name => ({ name }));
    }

    // Filter for visible categories (default to true if undefined)
    const visibleCats = cats.filter(c => c.visible !== false);

    if (visibleCats && visibleCats.length > 0) {
        // Default fallback icons if not provided in database
        const defaultIcons = {
            'Arduino': 'fa-solid fa-microchip',
            'Electronics': 'fa-solid fa-bolt',
            'Microcontrollers': 'fa-solid fa-microchip',
            'Sensors': 'fa-solid fa-wave-square',
            'Displays': 'fa-solid fa-tv',
            'Motors': 'fa-solid fa-rotate',
            'Power': 'fa-solid fa-bolt',
            'Accessories': 'fa-solid fa-box'
        };

        grid.innerHTML = visibleCats.map(cat => {
            const catName = typeof cat === 'string' ? cat : cat.name;
            const icon = (typeof cat === 'object' && cat.icon)
                ? cat.icon
                : (defaultIcons[catName] || 'fa-solid fa-microchip');

            return `
                <a href="shop.html?cat=${encodeURIComponent(catName)}" class="category-card">
                    <div class="category-icon">
                        <i class="${icon}"></i>
                    </div>
                    <div class="category-name">${catName}</div>
                </a>
            `;
        }).join('');
    } else {
        grid.innerHTML = '<div style="text-align: center; padding: 2rem; grid-column: 1 / -1; color: var(--text-secondary);"><i class="fa-solid fa-ban" style="font-size: 2rem; margin-bottom: 1rem;"></i><p>No categories available.</p></div>';
    }
}

// Load categories when page loads
document.addEventListener('DOMContentLoaded', () => {
    // First try to display if categories already loaded
    displayCategoriesFromProducts();
});

// Also display when products are loaded (categories are fetched)
document.addEventListener('productsLoaded', () => {
    displayCategoriesFromProducts();
});

// Load trending products
document.addEventListener('productsLoaded', () => {
    const grid = document.getElementById('trending-products-grid');
    if (grid) {
        // Show featured (now trending) products, or if none marked as featured, show first 6 products
        const featured = (typeof products !== 'undefined' ? products : []).filter(p => p.featured);
        const productsToShow = featured.length > 0 ? featured : (typeof products !== 'undefined' ? products : []).slice(0, 6);

        if (typeof getProductHTML === 'function') {
            grid.innerHTML = productsToShow.map(p => getProductHTML(p)).join('');
        }
    }
});

// Add navbar scroll effect
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    }
});

// Failsafe: If products don't load within 5 seconds, show error or empty state
setTimeout(() => {
    const catGrid = document.getElementById('home-categories-grid');
    if (catGrid && (catGrid.textContent.includes('Loading') || catGrid.innerHTML.includes('fa-spin'))) {
        console.warn('Category loading timed out. Checking global data...');
        const cats = window.categories || [];
        const prods = window.products || [];

        if (cats.length > 0 || prods.length > 0) {
            displayCategoriesFromProducts();
        } else {
            catGrid.innerHTML = `
                <div style="text-align: center; padding: 2rem; grid-column: 1 / -1; color: var(--text-secondary);">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; margin-bottom: 1rem; color: #f59e0b;"></i>
                    <p>Unable to load categories. Please <a href="javascript:location.reload()" style="color: var(--secondary); font-weight: 700;">Refresh Page</a></p>
                </div>
            `;
        }
    }
}, 5000);
