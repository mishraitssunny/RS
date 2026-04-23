// Professional Authentication System for RS Projects
// Handles: Login, Signup, Google Auth, Password Reset, Profile Management

const Auth = {
    user: null,

    // Initialize - Check session and update UI
    async init() {
        if (typeof supabase === 'undefined') {
            console.error('Supabase not found. Make sure supabase-config.js is loaded.');
            return;
        }

        // Check current session
        const { data: { session } } = await supabase.auth.getSession();
        this.user = session?.user || null;

        // Listen for auth changes
        supabase.auth.onAuthStateChange((event, session) => {
            console.log('Auth state changed:', event);
            this.user = session?.user || null;

            // Reload cart logic when user changes
            if (typeof loadCart === 'function') {
                loadCart();

                // If user just signed in, merge their guest cart
                if (event === 'SIGNED_IN' && typeof mergeGuestCart === 'function') {
                    mergeGuestCart();
                }
            }

            this.updateUI();
        });

        this.updateUI();
    },

    // Login with Email/Password
    async login(email, password) {
        try {
            this.showLoading('Signing in...');
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;

            // Check if user is marked as deleted
            const { data: deletedCheck, error: deletedError } = await supabase
                .from('deleted_users')
                .select('user_id')
                .eq('user_id', data.user.id)
                .single();
            
            if (deletedCheck && !deletedError) {
                // User is deleted, sign them out
                await supabase.auth.signOut();
                throw new Error('This account has been deactivated. Please contact support.');
            }

            this.showToast('Welcome back!', 'success');
            setTimeout(() => window.location.href = 'profile.html', 1000);
        } catch (error) {
            this.showToast(error.message, 'error');
        } finally {
            this.hideLoading();
        }
    },

    // Signup with Email/Password and Name
    async signup(email, password, fullName) {
        try {
            this.showLoading('Creating account...');
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: { full_name: fullName }
                }
            });
            if (error) throw error;

            this.showToast('Account created! You are logged in.', 'success');
            setTimeout(() => window.location.href = 'profile.html', 1000);
        } catch (error) {
            this.showToast(error.message, 'error');
        } finally {
            this.hideLoading();
        }
    },

    // Google Login
    async loginWithGoogle() {
        try {
            // Set up the OAuth flow
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: { 
                    redirectTo: window.location.origin + '/profile.html',
                    skipBrowserRedirect: true // We'll handle redirect manually
                }
            });
            
            if (error) throw error;
            
            // Listen for the auth state change after OAuth
            const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
                if (event === 'SIGNED_IN' && session?.user) {
                    // Check if user is deleted
                    const { data: deletedCheck, error: deletedError } = await supabase
                        .from('deleted_users')
                        .select('user_id')
                        .eq('user_id', session.user.id)
                        .single();
                    
                    if (deletedCheck && !deletedError) {
                        // User is deleted, sign them out
                        await supabase.auth.signOut();
                        this.showToast('This account has been deactivated. Please contact support.', 'error');
                        return;
                    }
                    
                    this.showToast('Welcome back!', 'success');
                    setTimeout(() => window.location.href = 'profile.html', 1000);
                }
                subscription.unsubscribe();
            });
            
        } catch (error) {
            this.showToast(error.message, 'error');
        }
    },

    // Password Reset
    async forgotPassword(email) {
        try {
            this.showLoading('Sending reset link...');
            const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: window.location.origin + '/reset-password.html', // You might need to create this page
            });
            if (error) throw error;

            this.showToast('Password reset link sent to your email!', 'success');
        } catch (error) {
            this.showToast(error.message, 'error');
        } finally {
            this.hideLoading();
        }
    },

    // Logout
    async logout() {
        await supabase.auth.signOut();
        this.showToast('Signed out successfully', 'info');
        setTimeout(() => window.location.href = 'index.html', 500);
    },

    // Show Profile Dropdown Menu
    showProfileMenu(user) {
        // Remove existing menu if any
        const existingMenu = document.getElementById('profile-dropdown-menu');
        if (existingMenu) existingMenu.remove();

        const menu = document.createElement('div');
        menu.id = 'profile-dropdown-menu';

        const meta = user.user_metadata || {};
        const name = meta.full_name || 'User';

        menu.innerHTML = `
            <div class="dropdown-header">
                <span class="name">${name}</span>
                <span class="email">${user.email}</span>
            </div>
            <a href="profile.html" class="dropdown-link">
                <i class="fa-solid fa-user-circle"></i> My Profile
            </a>
            <a href="orders.html" class="dropdown-link">
                <i class="fa-solid fa-box-open"></i> My Orders
            </a>
            <button onclick="Auth.logout()" class="dropdown-logout">
                <i class="fa-solid fa-power-off"></i> Logout
            </button>
        `;

        document.body.appendChild(menu);

        // Close menu when clicking outside
        setTimeout(() => {
            document.addEventListener('click', closeMenu);
        }, 10);

        function closeMenu(e) {
            const authBtn = document.getElementById('auth-btn');
            if (!menu.contains(e.target) && (!authBtn || !authBtn.contains(e.target))) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        }
    },

    // Upload Avatar to Supabase Storage
    async uploadAvatar(file) {
        try {
            if (!this.user) throw new Error("No user logged in.");

            const fileExt = file.name.split('.').pop();
            const fileName = `${this.user.id}-${Date.now()}.${fileExt}`;
            const filePath = `${fileName}`;

            this.showLoading('Uploading image...');

            // Try 'avatars' bucket first
            const { error: uploadError, data } = await supabase.storage
                .from('avatars')
                .upload(filePath, file, {
                    cacheControl: '3600',
                    upsert: true
                });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath);

            return publicUrl;
        } catch (error) {
            console.error("Upload error:", error);
            let msg = "Upload failed.";
            if (error.message.includes("bucket_not_found") || error.status === 404) {
                msg = "Storage bucket 'avatars' not found. Please create it in Supabase Storage and make it PUBLIC.";
            } else {
                msg = error.message;
            }
            this.showToast(msg, "error");
            return null;
        } finally {
            this.hideLoading();
        }
    },

    // Update Profile (Name & Avatar)
    async updateProfile(fullName, avatarUrl) {
        try {
            this.showLoading('Updating profile...');
            const updates = {
                data: {
                    full_name: fullName,
                    avatar_url: avatarUrl
                }
            };

            const { error } = await supabase.auth.updateUser(updates);
            if (error) throw error;

            this.showToast('Profile updated!', 'success');
            return true;
        } catch (error) {
            this.showToast(error.message, 'error');
            return false;
        } finally {
            this.hideLoading();
        }
    },

    // Update Navbar UI
    updateUI() {
        const navIcons = document.querySelector('.nav-icons');
        if (!navIcons) return;

        // Remove existing auth button if any
        let existingBtn = document.getElementById('auth-btn');
        if (existingBtn) existingBtn.remove();

        // Also remove any duplicate profile links just in case
        const oldLinks = document.querySelectorAll('.nav-auth-link');
        oldLinks.forEach(l => l.remove());

        // Create new button
        const btn = document.createElement('a');
        btn.id = 'auth-btn';
        btn.className = 'nav-auth-link';

        if (this.user) {
            const meta = this.user.user_metadata || {};
            // Use UI Avatars for consistent look
            const name = meta.full_name || 'User';
            const avatar = meta.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&bold=true`;

            // Create a dropdown menu for profile
            btn.style.cursor = 'pointer';
            btn.style.position = 'relative';
            btn.innerHTML = `
                <img src="${avatar}" alt="Profile" style="width: 32px; height: 32px; border-radius: 50%; border: 2px solid var(--primary); object-fit: cover;">
            `;
            btn.title = "Click for menu";

            // Add click handler to show dropdown
            btn.onclick = (e) => {
                e.preventDefault();
                this.showProfileMenu(this.user);
            };
        } else {
            btn.href = 'login.html';
            btn.className = 'btn btn-primary nav-auth-link';
            btn.style.padding = '0.5rem 1rem';
            btn.style.fontSize = '0.9rem';
            btn.innerHTML = 'Login';
        }

        // Insert as first item in nav-icons
        navIcons.insertBefore(btn, navIcons.firstChild);

        // --- NEW: Mobile Menu Enhancements ---
        const mobileProfileSection = document.getElementById('mobile-profile-section');
        const mobileLogoutContainer = document.getElementById('mobile-logout-container');

        if (mobileProfileSection) {
            if (this.user) {
                const meta = this.user.user_metadata || {};
                const name = meta.full_name || 'User';
                const avatar = meta.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&bold=true`;

                mobileProfileSection.innerHTML = `
                    <div class="mobile-profile-card">
                        <div class="mobile-user-header">
                            <img src="${avatar}" alt="Avatar" class="mobile-user-avatar">
                            <div class="mobile-user-info">
                                <span class="mobile-user-name">${name}</span>
                                <span class="mobile-user-email">${this.user.email}</span>
                            </div>
                        </div>
                        <a href="profile.html" class="mobile-edit-profile-btn" onclick="toggleMobileMenu()">
                            <i class="fa-solid fa-pen-nib"></i> Edit Profile
                        </a>
                    </div>
                `;
                if (mobileLogoutContainer) mobileLogoutContainer.style.display = 'block';
            } else {
                mobileProfileSection.innerHTML = `
                    <div class="mobile-login-card">
                        <div class="mobile-login-header">
                            <div class="mobile-login-icon">
                                <i class="fa-solid fa-circle-user"></i>
                            </div>
                            <div class="mobile-login-text">
                                <span class="welcome-msg">Welcome to RS Projects</span>
                                <span class="sub-msg">Sign in to manage your orders</span>
                            </div>
                        </div>
                        <a href="login.html" class="mobile-login-button" onclick="toggleMobileMenu()">
                            <i class="fa-solid fa-right-to-bracket"></i> Login / Sign Up
                        </a>
                    </div>
                `;
                if (mobileLogoutContainer) mobileLogoutContainer.style.display = 'none';
            }
        }
    },

    // Toast Notification System
    showToast(message, type = 'info') {
        // Create container if not exists
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.cssText = `
                position: fixed; top: 80px; right: 20px; z-index: 9999;
                display: flex; flex-direction: column; gap: 10px;
            `;
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');

        const colors = {
            success: '#10b981', // green
            error: '#ef4444',   // red
            info: '#3b82f6'     // blue
        };
        const iconClass = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-triangle-exclamation' : 'fa-info-circle';

        toast.style.cssText = `
            background: white; border-left: 4px solid ${colors[type]};
            padding: 12px 20px; border-radius: 4px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            display: flex; align-items: center; gap: 12px; min-width: 250px;
            transform: translateX(100%); transition: transform 0.3s ease;
        `;
        toast.innerHTML = `
            <i class="fa-solid ${iconClass}" style="color: ${colors[type]}; font-size: 1.2rem;"></i>
            <span style="font-size: 0.95rem; color: #333;">${message}</span>
        `;

        container.appendChild(toast);

        // Slide in
        requestAnimationFrame(() => toast.style.transform = 'translateX(0)');

        // Remove after 3s
        setTimeout(() => {
            toast.style.transform = 'translateX(120%)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    // Loading Overlay
    showLoading(text = 'Loading...') {
        let loader = document.getElementById('glob-loader');
        if (!loader) {
            loader = document.createElement('div');
            loader.id = 'glob-loader';
            loader.style.cssText = `
                position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(255,255,255,0.8); backdrop-filter: blur(2px);
                z-index: 10000; display: flex; flex-direction: column;
                justify-content: center; align-items: center;
            `;
            document.body.appendChild(loader);
        }
        loader.innerHTML = `
            <div class="spinner" style="border: 4px solid #f3f3f3; border-top: 4px solid var(--primary, #333); border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite;"></div>
            <p style="margin-top: 10px; font-weight: 600; color: var(--primary, #333);">${text}</p>
            <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
        `;
    },

    hideLoading() {
        const loader = document.getElementById('glob-loader');
        if (loader) loader.remove();
    }
};

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Auth.init());
} else {
    Auth.init();
}
