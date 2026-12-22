const playerForm = document.getElementById('playerForm');
const teamId = playerForm.dataset.teamId;
const playerFields = ['name', 'nationality', 'age', 'position', 'matches', 'goals', 'assists'];
let editingCard = null;
let playerFormBusy = false;

// 1. Show the spinner and prevent two operations at the same time.
function setPlayerLoading(loading) {
    playerFormBusy = loading;
    const indicator = document.getElementById('player-loading');
    if (loading) {
        indicator.classList.remove('hidden');
    } else {
        indicator.classList.add('hidden');
    }
}

// Use the same Bootstrap modal for server and connection errors.
function showPlayerError(message) {
    document.getElementById('playerErrorMessage').textContent = message;
    $('#playerErrorModal').modal('show');
}

// 2. Check each field and show its error directly below it.
function validatePlayerField(field, type) {
    const value = playerForm.elements[field].value.trim();
    const error = document.getElementById('player-' + field + '-error');
    const group = document.getElementById('player-' + field + '-group');
    let message = '';

    if (value === '') {
        message = 'Este campo es obligatorio.';
    } else if (type === 'text' && /[0-9]/.test(value)) {
        message = 'Este campo no puede contener números.';
    } else if (type === 'number' || type === 'age') {
        const number = Number(value);
        if (!Number.isInteger(number) || number < 0) {
            message = 'Introduce un número entero igual o mayor que 0.';
        } else if (type === 'age' && (number < 1 || number > 100)) {
            message = 'La edad debe estar entre 1 y 100.';
        }
    }

    error.textContent = message;
    if (message !== '') {
        group.classList.add('has-error');
        return false;
    }
    group.classList.remove('has-error');
    return true;
}

function validatePlayerForm() {
    let valid = true;
    // Check all fields, even if an earlier field is incorrect.
    if (!validatePlayerField('name', 'text')) valid = false;
    if (!validatePlayerField('nationality', 'text')) valid = false;
    if (!validatePlayerField('age', 'age')) valid = false;
    if (!validatePlayerField('position', 'text')) valid = false;
    if (!validatePlayerField('matches', 'number')) valid = false;
    if (!validatePlayerField('goals', 'number')) valid = false;
    if (!validatePlayerField('assists', 'number')) valid = false;
    return valid;
}

// 3. Return the form to its original place and prepare it for a new player.
function restorePlayerForm() {
    document.getElementById('playerFormHome').appendChild(playerForm);
    if (editingCard) {
        editingCard.querySelector('article').style.display = '';
        editingCard = null;
    }

    for (let i = 0; i < playerFields.length; i++) {
        const field = playerFields[i];
        playerForm.elements[field].value = '';
        document.getElementById('player-' + field + '-error').textContent = '';
        document.getElementById('player-' + field + '-group').classList.remove('has-error');
    }

    playerForm.action = '/savePlayer/' + teamId + '/';
    document.getElementById('player-form-heading').textContent = 'Nuevo jugador';
    document.getElementById('playerSubmitButton').textContent = 'Crear';
    document.getElementById('cancelPlayerEditButton').style.display = 'none';
}

function cancelPlayerEdit() {
    if (playerFormBusy) return;
    restorePlayerForm();
    document.getElementById('playerMessage').textContent = '';
}

// 4. Load the selected player and move the form into that player's card.
async function editPlayer(event) {
    event.preventDefault();
    if (playerFormBusy) return;

    const editForm = event.currentTarget;
    const card = editForm.closest('.player-card');
    setPlayerLoading(true);
    try {
        const response = await fetch(editForm.action, {
            method: 'POST',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok) {
            showPlayerError(result.message || 'No se pudo cargar el jugador.');
            return;
        }

        restorePlayerForm();
        for (let i = 0; i < playerFields.length; i++) {
            const field = playerFields[i];
            playerForm.elements[field].value = result.player[field];
        }

        playerForm.action = '/savePlayer/' + teamId + '/' + result.player._id;
        document.getElementById('player-form-heading').textContent = 'Editar jugador';
        document.getElementById('playerSubmitButton').textContent = 'Guardar cambios';
        document.getElementById('cancelPlayerEditButton').style.display = 'inline-block';
        document.getElementById('playerMessage').textContent = '';
        editingCard = card;
        card.querySelector('article').style.display = 'none';
        card.appendChild(playerForm);
    } catch (error) {
        showPlayerError('No se pudo cargar el jugador. Comprueba la conexión.');
    } finally {
        setPlayerLoading(false);
    }
}

// 5. Create or edit using the form's current action, then reload only the list.
async function processPlayerData(event) {
    event.preventDefault();
    if (playerFormBusy) return;

    document.getElementById('playerMessage').textContent = '';
    if (!validatePlayerForm()) {
        showPlayerError('Revisa los errores que aparecen debajo de los campos.');
        return;
    }

    const data = new FormData(playerForm);
    setPlayerLoading(true);
    try {
        const response = await fetch(playerForm.action, {
            method: 'POST',
            body: new URLSearchParams(data)
        });
        const result = await response.json();
        if (!response.ok || !result.valid) {
            showPlayerError(result.message || 'No se pudo guardar el jugador.');
            return;
        }

        document.getElementById('playerMessage').textContent = result.message;
        const listResponse = await fetch('/team/' + teamId + '/players');
        if (!listResponse.ok) {
            showPlayerError('El jugador se ha guardado, pero no se pudo actualizar la lista.');
            return;
        }
        const html = await listResponse.text();
        // Move the form out of the card before replacing the list's HTML.
        restorePlayerForm();
        document.getElementById('playerList').innerHTML = html;
    } catch (error) {
        showPlayerError('No se pudo completar la petición. Comprueba la conexión.');
    } finally {
        setPlayerLoading(false);
    }
}

// 6. Delete the player on the server, then remove its card from the page.
async function deletePlayer(event) {
    event.preventDefault();
    if (playerFormBusy) return;

    const deleteForm = event.currentTarget;
    setPlayerLoading(true);
    try {
        const response = await fetch(deleteForm.action, {
            method: 'POST',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok) {
            showPlayerError(result.message || 'No se pudo borrar el jugador.');
            return;
        }

        deleteForm.closest('.player-card').remove();
        if (!document.querySelector('#playerList .player-card')) {
            document.getElementById('playerList').innerHTML =
                '<div style="text-align: center; margin: 100px;">' +
                '<h5>No hay jugadores en este equipo.</h5></div>';
        }
        document.getElementById('playerMessage').textContent = result.message;
    } catch (error) {
        showPlayerError('No se pudo borrar el jugador. Comprueba la conexión.');
    } finally {
        setPlayerLoading(false);
    }
}
