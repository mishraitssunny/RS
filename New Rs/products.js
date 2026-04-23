// Centralized Product Logic (Supabase Integrated)
var products = window.products = [];
var categories = window.categories = [];
var categoryNames = window.categoryNames = [];

/**
 * Normalize stock status from DB.
 */
function normalizeProductStock(p) {
    if (!p || typeof p !== 'object') return p;

    // Check 'stock' number or 'in_stock' boolean
    const stockNum = p.stock != null && p.stock !== '' ? Number(p.stock) : NaN;
    const hasNumericStock = !Number.isNaN(stockNum);

    if (hasNumericStock) {
        p.in_stock = stockNum > 0;
    } else if (p.in_stock === false || p.in_stock === 'false' || p.in_stock === 0) {
        p.in_stock = false;
    } else if (p.in_stock === true || p.in_stock === 'true' || p.in_stock === 1) {
        p.in_stock = true;
    } else if (typeof p.in_stock === 'boolean') {
        p.in_stock = p.in_stock;
    } else {
        p.in_stock = true; // Default to in stock
    }
    return p;
}

// Utility function to escape HTML and prevent XSS
function escapeHtml(text) {
    if (text == null) return '';
    const str = String(text);
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return str.replace(/[&<>"']/g, m => map[m]);
}

// Helper to get Product HTML
function getProductHTML(p) {
    const safeName = escapeHtml(String(p.name ?? ''));
    const safeCategory = escapeHtml(String(p.category ?? ''));
    const safePrice = Number(p.price ?? 0);
    // Use actual original price from DB, or null if not set
    const originalPrice = p.original_price ? Number(p.original_price) : null;
    const hasDiscount = originalPrice && originalPrice > safePrice;

    // Always use only clean image URL — never inject full HTML
    let imgUrl = null;
    if (p.image && typeof p.image === 'string') {
        const str = p.image.trim();
        const looksLikeHtml = str.includes('<') || str.includes('</div>');
        if (looksLikeHtml || str.includes('<img')) {
            const quoted = str.match(/src=["']([^"']+)["']/i);
            imgUrl = quoted ? quoted[1] : (str.match(/src=([^\s>]+)/i) || [])[1];
            if (imgUrl) imgUrl = imgUrl.replace(/^["']|["']$/g, '');
        } else if (str.startsWith('http') || str.startsWith('/') || str.startsWith('data:')) {
            imgUrl = str;
        }
    }
    const imageHTML = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" alt="${safeName}" loading="lazy" decoding="async">`
        : '';

    // Escape image URL for onclick (use clean URL)
    const escapedImage = (imgUrl || p.image || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');

    return `
        <div class="product-card ${!p.in_stock ? 'is-out-of-stock' : ''}" onclick="window.location.href='product.html?id=${p.id}'">
            ${!p.in_stock ? '<div class="out-of-stock-badge">Sold Out</div>' : ''}
            <div class="product-card-body">
                <div class="product-img-wrapper">
                    <div class="product-img">${imageHTML}</div>
                </div>
                <div class="product-info">
                    <h3 class="product-name" title="${safeName}">${safeName}</h3>
                    <div class="product-rating">
                        <i class="fa-solid fa-star"></i>
                        <i class="fa-solid fa-star"></i>
                        <i class="fa-solid fa-star"></i>
                        <i class="fa-solid fa-star"></i>
                        <i class="fa-solid fa-star-half-stroke"></i>
                        <span class="rating-count">1,240</span>
                    </div>
                    <div class="product-price-wrapper">
                        ${hasDiscount ? `<span class="original-price" style="margin-right: 8px;">₹${originalPrice.toLocaleString('en-IN')}</span>` : ''}
                        <span class="product-price">₹${safePrice.toLocaleString('en-IN')}</span>
                    </div>
                    <div class="delivery-info">
                        <span class="prime-badge">prime</span>
                        <span>FREE delivery tomorrow</span>
                    </div>
                    <button class="add-btn-v2"
                        ${!p.in_stock ? 'disabled' : ''}
                        data-product-id="${p.id}"
                        data-product-name="${safeName.replace(/"/g, '&quot;')}"
                        data-product-price="${safePrice}"
                        data-product-image="${escapedImage}"
                        onclick="event.stopPropagation(); addProductToCart(this)">
                        <span class="add-text">${p.in_stock ? 'Add to Cart' : 'Out of Stock'}</span>
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Fetch all data from Supabase
// Fetch all data from Supabase
async function fetchProducts() {
    console.log('Fetching products...');
    if (typeof supabase === 'undefined' || !supabase) {
        console.warn("Supabase not configured. Using empty data.");
        // Even if missing, we must fire the event so UI doesn't hang
        window.products = [];
        window.categories = [];
        document.dispatchEvent(new CustomEvent('productsLoaded'));
        return;
    }

    try {
        // Fetch Categories with all details including icons
        const { data: cats, error: catError } = await supabase.from('categories').select('*');
        if (catError) console.error('Category error:', catError);

        window.categories = cats || [];
        if (typeof categories !== 'undefined') {
            categories = window.categories;
        }

        // Also create a simple array of category names for backward compatibility
        window.categoryNames = (cats || []).map(c => typeof c === 'string' ? c : c.name);
        if (typeof categoryNames !== 'undefined') {
            categoryNames = window.categoryNames;
        }

        // Fetch Products (ensure in_stock and stock columns are selected)
        const { data: prods, error: prodError } = await supabase.from('products').select('*').order('created_at', { ascending: false });
        if (prodError) console.error('Product error:', prodError);

        const raw = prods || [];
        window.products = raw.map(p => normalizeProductStock({ ...p }));
        // Support legacy 'products' global usage
        if (typeof products !== 'undefined') products = window.products;

        console.log(`Loaded ${window.products.length} products and ${window.categories.length} categories.`);

        // Trigger custom event so pages know data is ready
        document.dispatchEvent(new CustomEvent('productsLoaded'));
    } catch (err) {
        console.error("Error fetching data:", err);
        // Dispatch error event but ALSO dispatch success with empty data to clear loading states
        document.dispatchEvent(new CustomEvent('productsLoadError', { detail: { error: err } }));
        // Ensure UI doesn't hang
        if (!window.products) window.products = [];
        document.dispatchEvent(new CustomEvent('productsLoaded'));
    }
}

// Search Functions
function searchProducts(query) {
    if (!query.trim()) return [];

    const lowerQuery = query.toLowerCase();
    return (window.products || []).filter(p => {
        const name = (p.name || '').toLowerCase();
        const category = (p.category || '').toLowerCase();
        const description = (p.description || '').toLowerCase();

        return name.includes(lowerQuery) ||
            category.includes(lowerQuery) ||
            description.includes(lowerQuery);
    });
}

function handleNavbarSearch() {
    const input = document.getElementById('navbar-search');
    const resultsContainer = document.getElementById('navbar-search-results');
    const query = input.value.trim();

    if (!query || query.length < 2) {
        resultsContainer.classList.remove('active');
        return;
    }

    const results = searchProducts(query);

    if (results.length === 0) {
        resultsContainer.innerHTML = '<div class="search-result-item" style="cursor: default;"><i class="fa-solid fa-search" style="margin-right: 0.5rem;"></i> No products found</div>';
    } else {
        resultsContainer.innerHTML = results.slice(0, 5).map(p => `
            <div class="search-result-item" onclick="goToSearchResults('${encodeURIComponent(query)}')">
                <div class="search-result-name">${escapeHtml(p.name)}</div>
                <div class="search-result-category">₹${p.price} • ${escapeHtml(p.category)}</div>
            </div>
        `).join('');
    }

    resultsContainer.classList.add('active');
}

function performSearch() {
    const input = document.getElementById('navbar-search');
    if (input.value.trim()) {
        goToSearchResults(input.value.trim());
    }
}

function goToSearchResults(query) {
    window.location.href = `shop.html?search=${encodeURIComponent(query)}`;
}

function filterSearchResults() {
    const input = document.getElementById('main-search');
    const resultsContainer = document.getElementById('main-search-results');
    const query = input.value.trim();

    if (!query) {
        resultsContainer.innerHTML = '';
        return;
    }

    const results = searchProducts(query);

    if (results.length === 0) {
        resultsContainer.innerHTML = `
            <div class="search-no-results">
                <i class="fa-solid fa-magnifying-glass"></i>
                <p>No products found matching "<strong>${escapeHtml(query)}</strong>"</p>
            </div>
        `;
    } else {
        resultsContainer.innerHTML = `
            <div class="search-result-count">Found ${results.length} product${results.length !== 1 ? 's' : ''}</div>
            <div class="product-grid">
                ${results.map(p => getProductHTML(p)).join('')}
            </div>
        `;
    }
}

function performMainSearch() {
    const input = document.getElementById('main-search');
    if (input.value.trim()) {
        filterSearchResults();
        input.focus();
    }
}

// Close search results when clicking outside
document.addEventListener('click', function (e) {
    const navbarSearch = document.querySelector('.navbar-search');
    const resultsContainer = document.getElementById('navbar-search-results');

    if (navbarSearch && !navbarSearch.contains(e.target) && resultsContainer) {
        resultsContainer.classList.remove('active');
    }
});

// Mobile Search Toggle
function toggleMobileSearch() {
    const navbarSearch = document.querySelector('.navbar-search');
    const searchInput = document.getElementById('navbar-search');

    if (navbarSearch) {
        navbarSearch.classList.toggle('mobile-active');
        if (navbarSearch.classList.contains('mobile-active')) {
            // Focus input when opening
            setTimeout(() => searchInput.focus(), 100);
        }
    }
}

// Close mobile search when clicking outside
document.addEventListener('click', function (e) {
    const navbarSearch = document.querySelector('.navbar-search');
    const mobileSearchIcon = document.querySelector('.mobile-search-icon');

    if (navbarSearch && !navbarSearch.contains(e.target) && !mobileSearchIcon.contains(e.target)) {
        navbarSearch.classList.remove('mobile-active');
    }
});

// Initial fetch
if (typeof supabase !== 'undefined') {
    fetchProducts().catch(err => {
        console.error('Failed to fetch products:', err);
        // Emit event so pages can handle the error
        document.dispatchEvent(new CustomEvent('productsLoadError', { detail: { error: err } }));
    });
} else {
    console.error("Supabase config missing. Please include supabase-config.js before products.js");
}