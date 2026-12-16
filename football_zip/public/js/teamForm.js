const form = document.getElementById('new-team');
const nameInput = document.getElementById('name');
let latestNameCheck = 0;
const saveButton = document.getElementById('save-team');
const feedbackBox = document.getElementById('form-feedback');
const imageInput = document.getElementById('image');
const previewContainer = document.getElementById('image-preview-container');
const imagePreview = document.getElementById('image-preview');
const removeImageButton = document.getElementById('remove-selected-image');
let previewUrl = null;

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

async function checkTeamNameAvailability() {
    latestNameCheck++;
    const currentCheck = latestNameCheck;

    if (!validateName()) {
        return false;
    }

    const name = nameInput.value.trim();
    const teamId = form.querySelector('input[name="id"]').value.trim();
    const params = new URLSearchParams({ name, id: teamId });

    try {
        const response = await fetch(`/checkTeamName?${params}`);
        if (!response.ok) {
            return true;
        }

        const data = await response.json();

        if (currentCheck !== latestNameCheck) {
            return false;
        }

        if (data.exists) {
            setFieldError('name', 'Ya existe otro equipo con ese nombre.');
            return false;
        }

        setFieldError('name', '');
        return true;
    } catch {
        return true;
    }
}

function validateRequiredText(fieldId, message) {
    const value = document.getElementById(fieldId).value.trim();

    if (value === '') {
        setFieldError(fieldId, message);
        return false;
    }

    setFieldError(fieldId, '');
    return true;
}

function validateFoundationDate() {
    const value = document.getElementById('foundationDate').value.trim();

    if (value === '') {
        setFieldError('foundationDate', 'La fecha de fundación es obligatoria.');
        return false;
    }

    const today = new Date().toISOString().slice(0, 10);
    const parsedDate = new Date(`${value}T00:00:00Z`);
    const isValidDate =
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === value &&
        value <= today;

    if (!isValidDate) {
        setFieldError('foundationDate', 'Introduce una fecha de fundación válida que no sea futura.');
        return false;
    }

    setFieldError('foundationDate', '');
    return true;
}

function validateDescription() {
    const value = document.getElementById('description').value.trim();

    if (value.length < 10 || value.length > 1000) {
        setFieldError('description', 'La biografía debe tener entre 10 y 1000 caracteres.');
        return false;
    }

    setFieldError('description', '');
    return true;
}

function validateImage() {
    const imageInput = document.getElementById('image');
    const hasNewFile = imageInput.files.length > 0;
    const hasCurrentCrest = Boolean(document.getElementById('current-crest'));

    if (!hasNewFile && !hasCurrentCrest) {
        setFieldError('image', 'Selecciona una imagen para el escudo.');
        return false;
    }

    setFieldError('image', '');
    return true;
}

function clearSelectedImage() {
    imageInput.value = '';
    previewContainer.style.display = 'none';
    imagePreview.removeAttribute('src');

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }
}

function handleImageChange() {
    const file = imageInput.files[0];

    if (!file) {
        clearSelectedImage();
        return;
    }

    if (file.type && !file.type.startsWith('image/')) {
        clearSelectedImage();
        setFieldError('image', 'El archivo seleccionado debe ser una imagen.');
        return;
    }

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }

    previewUrl = URL.createObjectURL(file);
    imagePreview.src = previewUrl;
    previewContainer.style.display = 'block';
    setFieldError('image', '');
}

function validateOptionalInteger(fieldId, min, max, message) {
    const input = document.getElementById(fieldId);
    const rawValue = input.value.trim();

    if (input.validity && input.validity.badInput) {
        setFieldError(fieldId, message);
        return false;
    }

    if (rawValue === '') {
        setFieldError(fieldId, '');
        return true;
    }

    const number = Number(rawValue);
    if (!Number.isInteger(number) || number < min || number > max) {
        setFieldError(fieldId, message);
        return false;
    }

    setFieldError(fieldId, '');
    return true;
}

function validateTeamForm() {
    const checks = [
        validateName(),
        validateRequiredText('city', 'La ciudad es obligatoria.'),
        validateFoundationDate(),
        validateRequiredText('president', 'El presidente es obligatorio.'),
        validateImage(),
        validateRequiredText('stadium', 'El estadio es obligatorio.'),
        validateDescription(),
        validateOptionalInteger('points', 0, 150, 'Los puntos deben ser un número entero entre 0 y 150.'),
        validateOptionalInteger('seasons', 0, 200, 'Las temporadas deben ser un número entero entre 0 y 200.'),
        validateOptionalInteger('leagueTitles', 0, 200, 'Las ligas ganadas deben ser un número entero entre 0 y 200.'),
        validateOptionalInteger('best-position', 1, 20, 'La mejor posición debe estar entre 1 y 20.')
    ];

    return checks.every(Boolean);
}

function showFeedback(message, type, linkUrl) {
    feedbackBox.className = `alert alert-${type}`;
    feedbackBox.textContent = message;

    if (linkUrl) {
        feedbackBox.append(' ');
        const link = document.createElement('a');
        link.href = linkUrl;
        link.className = 'alert-link';
        link.textContent = 'Ver equipo';
        feedbackBox.appendChild(link);
    }

    feedbackBox.style.display = 'block';
}

async function submitTeamForm() {
    const isEditing = Boolean(form.querySelector('input[name="id"]').value.trim());
    const formData = new FormData(form);

    saveButton.disabled = true;

    try {
        const response = await fetch('/saveTeam', {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: formData
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            showFeedback(data.error || 'No se pudo guardar el equipo.', 'danger');
            return;
        }

        if (!isEditing) {
            form.reset();
        }
        showFeedback(data.message, 'success', data.returnUrl);
    } catch {
        showFeedback('No se pudo conectar con el servidor.', 'danger');
    } finally {
        saveButton.disabled = false;
    }
}

imageInput.addEventListener('change', handleImageChange);
removeImageButton.addEventListener('click', clearSelectedImage);

nameInput.addEventListener('input', checkTeamNameAvailability);

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    feedbackBox.style.display = 'none';

    const isFormValid = validateTeamForm();
    const isNameAvailable = await checkTeamNameAvailability();

    if (isFormValid && isNameAvailable) {
        await submitTeamForm();
    }
});

form.addEventListener('reset', () => {
    latestNameCheck++;
    feedbackBox.style.display = 'none';
    clearSelectedImage();
    form.querySelectorAll('.form-group.has-error').forEach((group) => {
        group.classList.remove('has-error');
    });
    form.querySelectorAll('.help-block').forEach((span) => {
        span.textContent = '';
    });
});