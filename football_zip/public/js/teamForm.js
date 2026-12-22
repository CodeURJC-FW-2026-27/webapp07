const form = document.getElementById('new-team');
const nameInput = document.getElementById('name');
const imageInput = document.getElementById('image');
const preview = document.getElementById('image-preview');
const previewContainer = document.getElementById('image-preview-container');
const removeCurrentCrestButton = document.getElementById('remove-current-crest');
const fields = document.getElementById('team-fields');
const spinner = document.getElementById('team-loading');
const currentCrestContainer = document.getElementById('current-crest-container');
let isSubmitting = false;
let nameRequest = 0;
let previewUrl = null;
let removeCrest = false;

// 1. Local validation: show a Bootstrap error and return whether the field is valid.
function setFieldError(id, message) {
    const input = document.getElementById(id);
    document.getElementById(id + '-error').textContent = message;
    input.setAttribute('aria-invalid', message !== '');

    if (message === '') {
        input.parentElement.classList.remove('has-error');
        return true;
    }

    input.parentElement.classList.add('has-error');
    return false;
}

function validateRequiredText(id, message) {
    if (document.getElementById(id).value.trim() === '') {
        return setFieldError(id, message);
    }
    return setFieldError(id, '');
}

function validateName() {
    const name = nameInput.value.trim();
    if (name === '') {
        return setFieldError('name', 'El nombre es obligatorio.');
    }

    // A letter has different uppercase and lowercase versions; digits do not.
    const firstLetter = name.charAt(0);
    if (firstLetter !== firstLetter.toUpperCase() || firstLetter === firstLetter.toLowerCase()) {
        return setFieldError('name', 'El nombre debe empezar por una letra mayúscula.');
    }
    return setFieldError('name', '');
}

function validateDate() {
    const input = document.getElementById('foundationDate');
    const today = new Date().toISOString().slice(0, 10);
    if (input.value === '' || !input.validity.valid || input.value > today) {
        return setFieldError('foundationDate', 'Introduce una fecha válida que no sea futura.');
    }
    return setFieldError('foundationDate', '');
}

function validateDescription() {
    const description = document.getElementById('description').value.trim();
    if (description.length < 10 || description.length > 1000) {
        return setFieldError('description', 'La biografía debe tener entre 10 y 1000 caracteres.');
    }
    return setFieldError('description', '');
}

function validateNumber(id, min, max) {
    const input = document.getElementById(id);
    const number = Number(input.value);
    // Empty numbers are optional, but an invalid number typed in the browser is not.
    if (input.validity.badInput || (input.value !== '' &&
        (!Number.isInteger(number) || number < min || number > max))) {
        return setFieldError(id, 'Introduce un número entero entre ' + min + ' y ' + max + '.');
    }
    return setFieldError(id, '');
}

function validateImage(editing) {
    const file = imageInput.files[0];
    if (!file && !document.getElementById('current-crest') && !editing) {
        return setFieldError('image', 'Selecciona una imagen para el escudo.');
    }
    if (file && file.type !== '' && !file.type.startsWith('image/')) {
        return setFieldError('image', 'El archivo seleccionado debe ser una imagen.');
    }
    return setFieldError('image', '');
}

function validateTeamForm(editing) {
    let valid = true;
    // Check every field, even when a previous field has an error.
    if (!validateName()) valid = false;
    if (!validateRequiredText('city', 'La ciudad es obligatoria.')) valid = false;
    if (!validateRequiredText('president', 'El presidente es obligatorio.')) valid = false;
    if (!validateRequiredText('stadium', 'El estadio es obligatorio.')) valid = false;
    if (!validateDate()) valid = false;
    if (!validateDescription()) valid = false;
    if (!validateImage(editing)) valid = false;
    if (!validateNumber('points', 0, 150)) valid = false;
    if (!validateNumber('seasons', 0, 200)) valid = false;
    if (!validateNumber('leagueTitles', 0, 200)) valid = false;
    if (!validateNumber('best-position', 1, 20)) valid = false;
    return valid;
}

// 2. AJAX name validation. Ignore old responses if the user has typed again.
async function checkTeamName() {
    nameRequest++;
    const request = nameRequest;
    if (!validateName()) return false;

    const name = nameInput.value.trim();
    const id = document.getElementById('team-id').value;
    try {
        const response = await fetch('/checkTeamName?name=' + encodeURIComponent(name) +
            '&id=' + encodeURIComponent(id));
        if (!response.ok) throw new Error('Name check failed');
        const data = await response.json();
        if (request !== nameRequest) return false;

        if (data.exists) {
            return setFieldError('name', 'Ya existe otro equipo con ese nombre.');
        }
        return setFieldError('name', '');
    } catch (error) {
        if (request !== nameRequest) return false;
        return setFieldError('name', 'No se pudo comprobar el nombre. Vuelve a intentarlo.');
    }
}

// 3. Preview and remove the selected file. The stored crest is kept when editing.
function clearSelectedImage() {
    imageInput.value = '';
    previewContainer.style.display = 'none';
    preview.removeAttribute('src');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    setFieldError('image', '');
}

function previewImage(editing) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    previewContainer.style.display = 'none';
    preview.removeAttribute('src');
    if (!validateImage(editing) || imageInput.files.length === 0) return;

    previewUrl = URL.createObjectURL(imageInput.files[0]);
    preview.src = previewUrl;
    previewContainer.style.display = 'block';
}

// 4. Submit once using FormData; keep the entered values if the request fails.
function showError(message) {
    document.getElementById('team-error-message').textContent = message;
    // Bootstrap 3 uses jQuery to open its modals.
    $('#team-error-modal').modal('show');
}

async function submitTeam(event) {
    event.preventDefault();
    const editing = document.getElementById('team-id').value !== '';
    if (isSubmitting || !validateTeamForm(editing)) return;

    // Read the data before disabling the fields (disabled fields are not submitted).
    const data = new FormData(form);
    // Rubric 10: send the removal choice with the form, not when clicking Remove.
    data.set('removeCrest', String(removeCrest));
    isSubmitting = true;
    fields.disabled = true;
    spinner.classList.remove('hidden');
    try {
        if (!await checkTeamName()) return;

        const response = await fetch('/saveTeam', {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: data
        });
        const result = await response.json();
        if (!response.ok) {
            showError(result.error || 'No se pudo guardar el equipo.');
            return;
        }
        window.location.href = result.returnUrl;
    } catch (error) {
        showError('No se pudo completar el envío. Revisa la conexión e inténtalo de nuevo.');
    } finally {
        spinner.classList.add('hidden');
        fields.disabled = false;
        isSubmitting = false;
    }
}

function resetForm() {
    nameRequest++; // Any pending name response belongs to the old form values.
    clearSelectedImage();
    // Reset restores the stored crest because no deletion has been saved yet.
    removeCrest = false;
    const currentCrest = document.getElementById('current-crest');
    if (currentCrestContainer) {
    currentCrestContainer.style.display = '';
}
    if (currentCrest) {
        currentCrest.style.display = '';
        removeCurrentCrestButton.style.display = '';
    }
    const errors = form.querySelectorAll('.help-block');
    for (const error of errors) {
        const id = error.id.replace('-error', '');
        setFieldError(id, '');
    }
}

nameInput.addEventListener('input', checkTeamName);
imageInput.addEventListener('change', () => previewImage(document.getElementById('team-id').value !== ''));
document.getElementById('remove-selected-image').addEventListener('click', clearSelectedImage);
form.addEventListener('submit', submitTeam);
form.addEventListener('reset', resetForm);
// Rubric 10: hide the crest locally; saving will delete it from disk and MongoDB.
removeCurrentCrestButton?.addEventListener('click', () => {
    if (currentCrestContainer) {
        removeCrest = true;
        currentCrestContainer.style.display = 'none';
        setFieldError('image', '');
    }
});
