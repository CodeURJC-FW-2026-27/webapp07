const playerFormElement = document.getElementById("playerForm");
const teamId = playerFormElement.dataset.teamId;
let editingPlayerId = playerFormElement.dataset.editingPlayerId || "";
let editingCard = null;
let playerFormBusy = false;

const playerFields = [
	"name",
	"nationality",
	"age",
	"position",
	"matches",
	"goals",
	"assists"
];

function setPlayerLoading(loading) {
    playerFormBusy = loading;

    const indicator = document.getElementById("player-loading");

    if (loading) {
        indicator.classList.remove("hidden");
    } else {
        indicator.classList.add("hidden");
    }
}

function restorePlayerForm() {
   const playerForm = document.getElementById("playerForm");

   document.getElementById("playerFormHome").appendChild(playerForm);

   if (editingCard) {
       editingCard.querySelector("article").style.display = "";
       editingCard = null;
   }

   editingPlayerId = "";
   playerForm.action = `/savePlayer/${teamId}/`;

   for (const field of playerFields) {
       playerForm.elements[field].value = "";

       document.getElementById(
           "player-" + field + "-error"
       ).textContent = "";

       document.getElementById(
           "player-" + field + "-group"
       ).classList.remove("has-error");
   }

   document.getElementById("player-form-heading").textContent =
       "Nuevo jugador";

   document.getElementById("playerSubmitButton").textContent = "Crear";

   document.getElementById("cancelPlayerEditButton").style.display =
       "none";
}

function cancelPlayerEdit() {
	if (playerFormBusy) {
		return;
	}

	restorePlayerForm();
}

async function editPlayer(event) {
   event.preventDefault();

   if (playerFormBusy) {
       return;
   }

   const form = event.currentTarget;
   const card = form.closest(".player-card");

   setPlayerLoading(true);

   try {
       const response = await fetch(form.action, {
           method: "POST",
           headers: { Accept: "application/json" }
       });

       const result = await response.json();

       if (!response.ok) {
           throw new Error(
               result.message || "No se pudo cargar el jugador."
           );
       }

       // Restore any previously edited card.
       restorePlayerForm();

       const playerForm = document.getElementById("playerForm");

       for (const field of playerFields) {
           playerForm.elements[field].value = result.player[field];
       }

       playerForm.action =
           "/savePlayer/" + result.teamId + "/" + result.player._id;

       editingPlayerId = String(result.player._id);
       editingCard = card;

       document.getElementById("player-form-heading").textContent =
           "Editar jugador";

       document.getElementById("playerSubmitButton").textContent =
           "Guardar cambios";

       document.getElementById("cancelPlayerEditButton").style.display =
           "inline-block";

       // Replace the visible card with the existing form.
       card.querySelector("article").style.display = "none";
       card.appendChild(playerForm);

	} catch (error) {
		showPlayerError(error.message);
	} finally {
		setPlayerLoading(false);
	}
}

async function deletePlayer(event) {
    event.preventDefault();

    if (playerFormBusy) {
        return;
    }

    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');

    button.disabled = true;
    setPlayerLoading(true);

    try {
        const response = await fetch(form.action, {
            method: "POST",
            headers: { Accept: "application/json" }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "No se pudo borrar el jugador."
            );
        }

        form.closest(".player-card").remove();

        const list = document.querySelector("#playerList .playerCards");

        if (!list.querySelector(".player-card")) {
            document.getElementById("playerList").innerHTML =
                '<div style="text-align: center; margin: 100px;">' +
                '<h5>No hay jugadores en este equipo.</h5></div>';
        }

        document.getElementById("playerMessage").textContent =
            result.message;

    } catch (error) {
        document.getElementById("playerMessage").textContent =
            error.message;

        button.disabled = false;
    } finally {
        setPlayerLoading(false);
    }
}

function showPlayerError(message) {
	const container = document.getElementById("playerErrorMessage");
	container.replaceChildren();

	if (Array.isArray(message)) {
		const list = document.createElement("ul");
		list.className = "list-unstyled";
		message.forEach(({ field, text }) => {
			const item = document.createElement("li");
			item.className = "player-error-item";
			item.style.marginBottom = "8px";
			const name = document.createElement("strong");
			name.textContent = field + ": ";
			item.append(name, document.createTextNode(text));
			list.appendChild(item);
		});
		container.appendChild(list);
	} else {
		container.textContent = message;
	}
	$("#playerErrorModal").modal("show");
}

function validatePlayerField(fieldId, fieldType) {
	const value = document.getElementById(fieldId).value.trim();
	const group = document.getElementById(fieldId + "-group");
	const error = document.getElementById(fieldId + "-error");

	error.textContent = "";
	group.classList.remove("has-error");

	if (value === "") {
   		error.textContent = "Este campo es obligatorio.";
	} else if (fieldType === "text" && /[0-9]/.test(value)) {
  		 	error.textContent = "Este campo no puede contener números.";
	} else if (fieldType === "number" || fieldType === "age") {
		const number = Number(value);

		if (!Number.isInteger(number) || number < 0) {
			error.textContent =
				"Introduce un número entero igual o mayor que 0.";
		} else if (fieldType === "age" && (number < 1 || number > 100)) {
			error.textContent =
				"La edad debe estar entre 1 y 100.";
		}
	}

	if (error.textContent !== "") {
		group.classList.add("has-error");
		return false;
	}

	return true;
}

async function processPlayerData(event) {
	event.preventDefault();

	if (playerFormBusy) {
		return;
	}

	const content = document.getElementById("playerMessage");
	content.textContent = "";

	let valid = true;

	if (!validatePlayerField("player-name", "text")) {
		valid = false;
	}

	if (!validatePlayerField("player-nationality", "text")) {
		valid = false;
	}

	if (!validatePlayerField("player-age", "age")) {
		valid = false;
	}

	if (!validatePlayerField("player-position", "text")) {
		valid = false;
	}

	if (!validatePlayerField("player-matches", "number")) {
		valid = false;
	}

	if (!validatePlayerField("player-goals", "number")) {
		valid = false;
	}

	if (!validatePlayerField("player-assists", "number")) {
		valid = false;
	}

	if (!valid) {
		const errors = Array.from(document.querySelectorAll(
			"#player-form-heading ~ .row .help-block"
		))
			.filter((error) => error.textContent.trim())
			.map((error) => ({
				field: error.closest(".form-group").querySelector("label").textContent.trim().replace(/\s*\*\s*$/, ""),
				text: error.textContent.trim()
			}));
		showPlayerError(errors);
		return;
	}

	const formData = new FormData(event.target);
	setPlayerLoading(true);
	try {
		const response = await fetch(event.target.action, {
			method: "POST",
			body: new URLSearchParams(formData)
		});
		const result = await response.json();

		if (!response.ok || !result.valid) {
			showPlayerError(result.message || "Revisa los datos e inténtalo de nuevo.");
			return;
		}

		content.textContent = result.message;
		const playersResponse = await fetch(`/team/${teamId}/players`);

		if (!playersResponse.ok) {
			showPlayerError("El jugador se ha guardado, pero no se ha podido actualizar la lista.");
			return;
		}

		const playersHtml = await playersResponse.text();

			// Return the form before replacing the list.
			restorePlayerForm();

			document.getElementById("playerList").innerHTML = playersHtml;
	} catch (error) {
		showPlayerError("No se pudo enviar el formulario. Comprueba los datos e inténtalo de nuevo.");
	}
	finally {
       setPlayerLoading(false);
   }
}
	