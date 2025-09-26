let balance = 100;
let darkMode = false;
let cart = [];
let total = 0;

// Load from localStorage
window.addEventListener('load', () => {
  const savedBalance = localStorage.getItem('balance');
  const savedDark = localStorage.getItem('darkMode');
  if (savedBalance) balance = parseFloat(savedBalance);
  if (savedDark === 'true') {
    darkMode = true;
    document.body.classList.add('dark');
  }
  updateBalance();
  // load cart
  const savedCart = localStorage.getItem('cart');
  if (savedCart) cart = JSON.parse(savedCart);
  total = cart.reduce((s, it) => s + it.price, 0);
  updateCartUI();
  // start automatic earnings (350$ every 5 minutes)
  startAutoEarnings();
  // (no monkey on load anymore)
});

// Insert a non-offensive monkey photo into the page (click to dismiss).
// Parameters: src (image URL), autoHideMs (milliseconds, 0 = never auto-hide)
function addMonkeyImage(src, autoHideMs) {
  const DEFAULT_SRC = 'https://images.unsplash.com/photo-1509718443690-d8e2fb3474b7?auto=format&fit=crop&w=600&q=80';
  const imageSrc = src || DEFAULT_SRC;
  // If already present, briefly re-show it
  let existing = document.getElementById('monkey-img');
  if (existing) {
    existing.classList.remove('hide');
    existing.classList.add('show');
    existing.style.pointerEvents = 'auto';
    if (autoHideMs && autoHideMs > 0) {
      setTimeout(() => hideMonkey(existing), autoHideMs);
    }
    return;
  }

  const img = document.createElement('img');
  img.id = 'monkey-img';
  img.className = '';
  img.src = imageSrc;
  img.alt = 'Friendly monkey';
  img.title = 'Click to dismiss';
  img.setAttribute('role', 'img');
  img.setAttribute('aria-label', 'Friendly monkey');
  img.onclick = function () { hideMonkey(img); };
  document.body.appendChild(img);
  // trigger fade-in on next frame
  requestAnimationFrame(() => { img.classList.add('show'); });

  if (autoHideMs && autoHideMs > 0) {
    setTimeout(() => hideMonkey(img), autoHideMs);
  }
}

function hideMonkey(img) {
  try {
    if (!img) img = document.getElementById('monkey-img');
    if (!img) return;
    img.classList.remove('show');
    img.classList.add('hide');
    img.style.pointerEvents = 'none';
    // wait for CSS transition then remove
    setTimeout(() => { const el = document.getElementById('monkey-img'); if (el && el.parentNode) el.parentNode.removeChild(el); }, 350);
  } catch (e) {}
}

// Try an array of image URLs and call addMonkeyImage with the first one that loads.
// Try an array of image URLs and call addMonkeyImage with the first one that loads.
// If none load, call onFailure() if provided (used to open a file picker as a last-resort).
function tryLoadFirstWorkingImage(urls, autoHideMs, onFailure) {
  // If user previously uploaded a custom image, prefer it (stored as data URL).
  try {
    const saved = localStorage.getItem('monkeyImageDataUrl');
    if (saved) { addMonkeyImage(saved, autoHideMs); return; }
  } catch (e) {}

  if (!urls || !urls.length) {
    if (onFailure) return onFailure();
    addMonkeyImage(null, autoHideMs);
    return;
  }
  let index = 0;

  function tryNext() {
    if (index >= urls.length) {
      if (onFailure) return onFailure();
      addMonkeyImage(null, autoHideMs);
      return;
    }
    const src = urls[index++];
    const img = new Image();
    let handled = false;
    img.onload = function () {
      if (handled) return; handled = true;
      addMonkeyImage(src, autoHideMs);
    };
    img.onerror = function () {
      if (handled) return; handled = true;
      tryNext();
    };
    // attempt to load; some browsers may block file:// when page served over http,
    // in which case onerror will fire and we'll try the next candidate.
    img.src = src;
    // set a timeout in case the load hangs
    setTimeout(() => { if (!handled) { handled = true; tryNext(); } }, 1200);
  }

  tryNext();
}

// Prompt the user to pick a local image file and show it as the monkey image.
function promptUserForLocalImage(autoHideMs) {
  try {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) {
        if (input && input.parentNode) input.parentNode.removeChild(input);
        return;
      }
      const reader = new FileReader();
      reader.onload = function (ev) {
          try { 
            addMonkeyImage(ev.target.result, autoHideMs);
            // persist the uploaded image as a data URL so it reliably appears next time
            try { localStorage.setItem('monkeyImageDataUrl', ev.target.result); } catch (err) {}
          } catch (err) {}
        if (input && input.parentNode) input.parentNode.removeChild(input);
      };
      reader.readAsDataURL(file);
    };
    // trigger file picker
    input.click();
  } catch (e) {
    // fallback to default image if file picker isn't available
    addMonkeyImage(null, autoHideMs);
  }
}

function buyItem(itemName, itemPrice) {
  const messageElement = document.getElementById('message');
  if (!messageElement) return;
  if (balance >= itemPrice) {
    balance -= itemPrice;
    // add to cart
    cart.push({ name: itemName, price: itemPrice });
    total += itemPrice;
    saveState();
    updateBalance();
    updateCartUI();
    messageElement.textContent = `✅ Added ${itemName} to cart ($${itemPrice.toFixed(2)}).`;
    messageElement.style.color = 'green';
  } else {
    messageElement.textContent = `❌ Not enough balance to buy ${itemName}.`;
    messageElement.style.color = 'red';
  }
}

function makeMoney() {
  const messageElement = document.getElementById('message');
  if (messageElement) {
    balance += 10;
    saveState();
    updateBalance();
    messageElement.textContent = '💵 You earned $10!';
    messageElement.style.color = 'blue';
  }
}

function updateBalance() {
  const balanceElement = document.getElementById('balance');
  if (balanceElement) balanceElement.textContent = `$${balance.toFixed(2)}`;
}

function saveState() {
  localStorage.setItem('balance', balance);
  localStorage.setItem('darkMode', darkMode);
  localStorage.setItem('cart', JSON.stringify(cart));
}

// Automatic earnings: adds 350$ every 5 minutes while the page is open
function startAutoEarnings() {
  // avoid duplicate intervals
  if (window.autoEarnInterval) return;
  const FIVE_MIN = 5 * 60 * 1000; // 300000 ms
  // add immediately? we'll wait the first interval (user didn't request immediate add)
  window.autoEarnInterval = setInterval(() => {
    balance += 350;
    saveState();
    updateBalance();
    // update cart UI in case other elements depend on balance
    try { updateCartUI(); } catch (e) {}
    const messageElement = document.getElementById('message');
    if (messageElement) {
      messageElement.textContent = '💸 Auto +$350 added to your balance';
      messageElement.style.color = 'purple';
      setTimeout(() => { messageElement.textContent = ''; }, 2500);
    }
  }, FIVE_MIN);
}

// Optional: stop auto earnings (not used now, but useful later)
function stopAutoEarnings() {
  if (window.autoEarnInterval) {
    clearInterval(window.autoEarnInterval);
    window.autoEarnInterval = null;
  }
}

// Dark mode toggle
document.addEventListener('DOMContentLoaded', function() {
  const toggle = document.getElementById('dark-mode-toggle');
  if (toggle) {
    toggle.onclick = function() {
      darkMode = !darkMode;
      document.body.classList.toggle('dark');
      saveState();
    };
  }
});

// Cart UI and modal handlers
function updateCartUI() {
  const countEls = document.querySelectorAll('#cart-count');
  countEls.forEach(el => el.textContent = cart.length);
  const totalModal = document.getElementById('total-modal');
  if (totalModal) totalModal.textContent = total.toFixed(2);
}

document.addEventListener('click', function (e) {
  // open cart
  const cartBtn = e.target.closest('#cart-btn');
  if (cartBtn) {
    const modal = document.getElementById('cart-modal');
    const cartItemsModal = document.getElementById('cart-items-modal');
    const cartMessage = document.getElementById('cart-message');
    if (!modal || !cartItemsModal) return;
    cartItemsModal.innerHTML = '';
    cart.forEach((item, idx) => {
      const li = document.createElement('li');
      li.textContent = `${item.name} - $${item.price.toFixed(2)}`;
      const removeBtn = document.createElement('button');
      removeBtn.className = 'remove-btn';
      removeBtn.textContent = 'Remove';
      removeBtn.onclick = function () {
        // refund
        cart.splice(idx, 1);
        total -= item.price;
        balance += item.price;
        saveState();
        updateBalance();
        updateCartUI();
        cartMessage.textContent = `🗑️ Removed ${item.name}. Refunded $${item.price.toFixed(2)}.`;
        setTimeout(() => { if (cartMessage) cartMessage.textContent = ''; }, 1400);
        // refresh modal
        cartBtn.click();
      };
      li.appendChild(removeBtn);
      cartItemsModal.appendChild(li);
    });
    const totalModal = document.getElementById('total-modal');
    if (totalModal) totalModal.textContent = total.toFixed(2);
    cartMessage.textContent = '';
    modal.style.display = 'block';
    return;
  }

  // close modal via close button
  if (e.target && e.target.id === 'close-cart-modal') {
    const modal = document.getElementById('cart-modal');
    if (modal) modal.style.display = 'none';
    return;
  }

  // checkout button inside modal
  if (e.target && e.target.id === 'checkout-btn-modal') {
    const btn = e.target;
    // prevent double clicks while processing
    if (btn.dataset.processing === 'true') return;
  // show the friendly monkey when user clicks Checkout (auto-hide after 3s)
  // try several candidate sources (relative project file, local Desktop, remote fallback)
  try {
    const candidates = [];
    // project-relative path (recommended if you copy the file into the project folder)
    candidates.push('./download (1).jpg');
    // explicit local desktop path (file://) — may be blocked by browser if page served over http
    const localPath = 'C:/Users/petar/Desktop/download (1).jpg';
    const localUrl = encodeURI('file:///' + localPath.replace(/\\/g, '/'));
    candidates.push(localUrl);
  // explicit root C: path (file://) — user requested C:\download (1).jpg
  const rootLocalPath = 'C:/download (1).jpg';
  const rootLocalUrl = encodeURI('file:///' + rootLocalPath.replace(/\\/g, '/'));
  candidates.push(rootLocalUrl);
    // remote fallback
    candidates.push('https://i.pinimg.com/1200x/cc/14/d7/cc14d7c6d4576a0dda7d3e6b2ce6ed54.jpg');

  tryLoadFirstWorkingImage(candidates, 3000, () => promptUserForLocalImage(3000));
  } catch (e) {
    // last-resort fallback
    try { addMonkeyImage(null, 3000); } catch (err) {}
  }
    btn.dataset.processing = 'true';
    const originalHTML = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('loading');
    // insert a small spinner and processing text
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Processing...';

    const cartMessage = document.getElementById('cart-message');
    if (cartMessage) cartMessage.textContent = '';

    // simulate processing (e.g. contacting server) then complete checkout
    setTimeout(() => {
      cart = [];
      total = 0;
      saveState();
      updateCartUI();
      if (cartMessage) cartMessage.textContent = '🎉 Checkout complete!';

      // restore button state and hide modal shortly after
      btn.disabled = false;
      btn.classList.remove('loading');
      btn.innerHTML = originalHTML;
      btn.dataset.processing = 'false';

      const modal = document.getElementById('cart-modal');
      setTimeout(() => { if (modal) modal.style.display = 'none'; if (cartMessage) cartMessage.textContent = ''; }, 1200);
    }, 1400);
    return;
  }
});

// close modal by clicking outside
window.addEventListener('click', function (ev) {
  const modal = document.getElementById('cart-modal');
  if (!modal) return;
  if (ev.target === modal) modal.style.display = 'none';
});
