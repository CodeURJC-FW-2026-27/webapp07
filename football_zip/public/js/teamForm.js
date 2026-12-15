const form = document.getElementById('new-team');

function setFieldError(fieldId, message) {
    const group = document.getElementById(fieldId).parentElement;
    const errorSpan = document.getElementById(`${fieldId}-error`);

    if (message) {
        group.classList.add('has-error');
        errorSpan.textContent = message;
    } else {
        group.classList.remove('has-error');
        errorSpan.textContent = '';
    }
}

function validateName() {
    const name = document.getElementById('name').value.trim();

    if (name === '') {
        setFieldError('name', 'El nombre es obligatorio.');
        return false;
    }
    if (!/^\p{Lu}/u.test(name)) {
        setFieldError('name', 'El nombre debe empezar por mayúscula.');
        return false;
    }

    setFieldError('name', '');
    return true;
}

form.addEventListener('submit', (event) => {
    if (!validateName()) {
        event.preventDefault(); 
    }
});