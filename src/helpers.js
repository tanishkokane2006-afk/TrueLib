// ui-helpers.js

export function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    // Update all toggles on the page
    const toggles = document.querySelectorAll('.theme-toggle');
    toggles.forEach(toggleBtn => {
        toggleBtn.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
        toggleBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const target = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', target);
            localStorage.setItem('theme', target);
            
            document.querySelectorAll('.theme-toggle').forEach(t => {
                t.textContent = target === 'dark' ? '☀️' : '🌙';
            });
        });
    });
}

export function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${message}</span> <button style="background:none;border:none;cursor:pointer;color:inherit;font-size:1.2rem;">&times;</button>`;
    
    toast.querySelector('button').addEventListener('click', () => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 300);
    });

    container.appendChild(toast);
    setTimeout(() => {
        if(document.body.contains(toast)) {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}

export function toggleBtnSpinner(btn, isLoading, originalText = "") {
    if (isLoading) {
        btn.dataset.originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner" style="vertical-align:middle; margin-right:8px;"></span> Wait...`;
    } else {
        btn.disabled = false;
        btn.innerHTML = originalText || btn.dataset.originalText;
    }
}

export function validateForm(formId) {
    const form = document.getElementById(formId);
    let isValid = true;
    
    // Clear old errors
    form.querySelectorAll('.error-msg').forEach(el => el.remove());
    form.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));

    form.querySelectorAll('input[required], select[required]').forEach(input => {
        if (!input.value.trim()) {
            isValid = false;
            input.classList.add('input-error');
            const msg = document.createElement('span');
            msg.className = 'error-msg';
            msg.textContent = 'This field is required';
            input.parentNode.appendChild(msg);
        }
    });

    const numbers = form.querySelectorAll('input[type="number"]');
    numbers.forEach(input => {
        if(input.value && parseInt(input.value) < 0) {
            isValid = false;
            input.classList.add('input-error');
            const msg = document.createElement('span');
            msg.className = 'error-msg';
            msg.textContent = 'Cannot be negative';
            input.parentNode.appendChild(msg);
        }
    });

    return isValid;
}

export function paginate(array, page_size, page_number) {
    return array.slice((page_number - 1) * page_size, page_number * page_size);
}

/** Array Sorting logic */
export function sortData(array, key, asc) {
    return array.sort((a, b) => {
        let valA = a[key] !== undefined && a[key] !== null ? a[key] : '';
        let valB = b[key] !== undefined && b[key] !== null ? b[key] : '';
        
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        
        if (valA < valB) return asc ? -1 : 1;
        if (valA > valB) return asc ? 1 : -1;
        return 0;
    });
}
