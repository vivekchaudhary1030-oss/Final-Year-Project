document.addEventListener("DOMContentLoaded", function() {

    // 1. Profile Photo Live Preview
    const photoInput = document.getElementById('photoUpload');
    const avatarPreview = document.getElementById('avatarPreview');

    if(photoInput) {
        photoInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if(file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    avatarPreview.src = e.target.result;
                }
                reader.readAsDataURL(file);
            }
        });
    }

    // 2. Profile Form Submission (Simulated for Frontend UI)
    const profileForm = document.getElementById('profileForm');
    if(profileForm) {
        profileForm.addEventListener('submit', function(e) {
            e.preventDefault(); // Prevent page reload
            
            const btn = document.getElementById('saveProfileBtn');
            const originalText = btn.innerText;
            
            // UI Loading state
            btn.innerHTML = 'Saving... ⏳';
            btn.style.opacity = '0.8';
            btn.style.pointerEvents = 'none';

            // Simulate network request (In real app, we use fetch API here)
            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.style.opacity = '1';
                btn.style.pointerEvents = 'auto';
                
                showToast("Profile settings saved successfully!");
            }, 1000);
        });
    }

    // 3. Password Form Submission
    const passwordForm = document.getElementById('passwordForm');
    if(passwordForm) {
        passwordForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const btn = this.querySelector('button');
            const originalText = btn.innerText;
            
            btn.innerHTML = 'Updating...';
            setTimeout(() => {
                btn.innerHTML = originalText;
                this.reset();
                showToast("Password updated securely!");
            }, 1000);
        });
    }
});

// Toast Notification Logic
function showToast(message) {
    const toast = document.getElementById("toast");
    toast.innerText = message;
    toast.className = "toast show";
    
    setTimeout(function(){ 
        toast.className = toast.className.replace("show", ""); 
    }, 3000);
}

// Watchlist UI Removal Logic
function removeWatchlist(element) {
    const item = element.closest('.watch-item');
    item.style.opacity = '0';
    item.style.transform = 'scale(0.9)';
    item.style.transition = 'all 0.3s ease';
    
    setTimeout(() => {
        item.remove();
        showToast("Removed from Watchlist");
    }, 300);
}
// Load dynamic watchlist on Profile load
document.addEventListener("DOMContentLoaded", function() {
    loadProfileWatchlist();
});

async function loadProfileWatchlist() {
    const container = document.getElementById('profileWatchlist');
    
    try {
        const res = await fetch('/api/watchlist');
        const items = await res.json();
        
        container.innerHTML = ''; // Clear dummy data
        
        if(items.length === 0) {
            container.innerHTML = '<p class="text-muted" style="text-align:center; padding:20px;">Your watchlist is empty.</p>';
            return;
        }

        items.forEach(item => {
            // Determine badge color
            let badgeClass = 'default';
            if (item.exchange === 'NSE') badgeClass = 'nse';
            else if (item.exchange === 'BSE') badgeClass = 'bse';
            else if (item.exchange.includes('NMS') || item.exchange.includes('NASDAQ')) badgeClass = 'nasdaq';
            else if (item.exchange.includes('NYSE')) badgeClass = 'nyse';

            const html = `
                <div class="watch-item">
                    <div style="cursor: pointer;" onclick="window.location.href='/stock-detail/${item.stock_symbol}'">
                        <strong>${item.stock_symbol}</strong>
                        <span class="badge ${badgeClass}" style="display:block; width:fit-content; margin-top:3px;">${item.exchange}</span>
                    </div>
                    <button class="btn-remove" onclick="removeDynamicWatchlist(this, '${item.stock_symbol}')">❌</button>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', html);
        });

    } catch(err) { console.error("Failed to load watchlist", err); }
}

async function removeDynamicWatchlist(element, symbol) {
    try {
        await fetch('/api/watchlist/remove', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbol: symbol })
        });
        
        const item = element.closest('.watch-item');
        item.style.opacity = '0';
        item.style.transform = 'scale(0.9)';
        item.style.transition = 'all 0.3s ease';
        
        setTimeout(() => {
            item.remove();
            showToast(`Removed ${symbol} from Watchlist`);
        }, 300);
        
    } catch(err) { console.error("Error removing from watchlist", err); }
}