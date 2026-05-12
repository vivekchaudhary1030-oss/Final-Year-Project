document.addEventListener("DOMContentLoaded", function() {
    const searchInput = document.getElementById('globalSearchInput');
    const searchDropdown = document.getElementById('searchDropdown');

    // Only run if the search bar exists on the current page
    if (!searchInput || !searchDropdown) return;

    let debounceTimer;
    let currentFocus = -1;

    // 1. Listen for typing in the search bar
    searchInput.addEventListener('input', function(e) {
        clearTimeout(debounceTimer);
        const query = e.target.value.trim();

        if (query.length < 1) {
            closeDropdown();
            return;
        }

        // Debounce: Wait 300ms after user stops typing before calling API
        debounceTimer = setTimeout(async () => {
            try {
                // Call our Flask API (which uses yfinance internally)
                const res = await fetch(`/api/search?q=${query}`);
                const data = await res.json();
                renderSuggestions(data);
            } catch (err) {
                console.error("Search error:", err);
            }
        }, 300); 
    });

    // 2. Render the Dropdown UI
    function renderSuggestions(results) {
        searchDropdown.innerHTML = '';
        currentFocus = -1;

        if (results.length === 0) {
            searchDropdown.innerHTML = `
                <div class="search-item" style="pointer-events: none;">
                    <div class="search-item-info">
                        <strong class="text-muted">No results found</strong>
                    </div>
                </div>`;
            searchDropdown.classList.add('active');
            return;
        }

        results.forEach((item) => {
            const div = document.createElement('div');
            div.className = 'search-item';
            div.setAttribute('data-symbol', item.symbol);
            
            // Determine badge color based on exchange
            let badgeClass = 'default';
            if (item.exchange === 'NSE') badgeClass = 'nse';
            else if (item.exchange === 'BSE') badgeClass = 'bse';
            else if (['NMS', 'NASDAQ', 'NCM', 'NGM'].includes(item.exchange)) badgeClass = 'nasdaq';
            else if (['NYQ', 'NYSE'].includes(item.exchange)) badgeClass = 'nyse';

            div.innerHTML = `
                <div class="search-item-info">
                    <strong>${item.name}</strong>
                    <span>${item.symbol} • ${item.type || 'Asset'}</span>
                </div>
                <span class="badge ${badgeClass}">${item.exchange || 'N/A'}</span>
            `;

            // Click event to redirect
            div.addEventListener('click', function() {
                window.location.href = `/stock-detail/${item.symbol}`;
            });

            searchDropdown.appendChild(div);
        });

        searchDropdown.classList.add('active');
    }

    // 3. Keyboard Navigation (Arrows & Enter)
    searchInput.addEventListener('keydown', function(e) {
        let items = searchDropdown.getElementsByClassName('search-item');
        if (!searchDropdown.classList.contains('active') || items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            currentFocus++;
            addActive(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            currentFocus--;
            addActive(items);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (currentFocus > -1) {
                if (items[currentFocus]) items[currentFocus].click();
            } else {
                // If user just presses enter, click the first result automatically
                if (items[0] && items[0].getAttribute('data-symbol')) {
                    items[0].click();
                }
            }
        }
    });

    function addActive(items) {
        if (!items) return false;
        removeActive(items);
        if (currentFocus >= items.length) currentFocus = 0;
        if (currentFocus < 0) currentFocus = (items.length - 1);
        items[currentFocus].classList.add('selected');
        
        // Ensure selected item scrolls into view
        items[currentFocus].scrollIntoView({ block: "nearest" });
    }

    function removeActive(items) {
        for (let i = 0; i < items.length; i++) {
            items[i].classList.remove('selected');
        }
    }

    function closeDropdown() {
        searchDropdown.classList.remove('active');
        searchDropdown.innerHTML = '';
        currentFocus = -1;
    }

    // Close dropdown when clicking anywhere outside
    document.addEventListener('click', function(e) {
        if (e.target !== searchInput) {
            closeDropdown();
        }
    });
});