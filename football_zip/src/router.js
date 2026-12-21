import express from 'express';

import * as league from './board.js';

const router = express.Router();
export default router;

// Translate stored position codes only when preparing visible player details.
const POSITION_LABELS = {
    goalkeeper: 'portero',
    defender: 'defensa',
    midfielder: 'centrocampista',
    forward: 'delantero'
};

function getTeamView(team) {
    return {
        ...team,
        players: team.players.map(player => ({
            ...player,
            positionLabel: POSITION_LABELS[player.position] ?? player.position
        }))
    };
}

// Load the team links shared by the navigation menu.
async function getMenuData() {
    const allTeams = await league.getAllTeams();
    return {
        allTeams,
        hasTeams: allTeams.length > 0
    };
}

// Build the filter URL using English query parameter names and preserve the original page.
function getFilteredUrl(city, page, originPage) {
    const params = new URLSearchParams({
        city,
        page: String(page),
        originPage: String(originPage)
    });
    return `/filter?${params}`;
}

// Rubric 3, 5, 9: show six teams per page, city filters and detail links.
async function renderIndex(res, city, requestedPage, originPage) {
    const pageSize = 6;
    const totalTeams = await league.getTeamCount(city);
    const totalPages = Math.max(1, Math.ceil(totalTeams / pageSize));
    const currentPage = Math.min(requestedPage, totalPages);

    if (requestedPage !== currentPage) {
        return res.redirect(
            city
                ? getFilteredUrl(city, currentPage, originPage)
                : `/index/${currentPage}`
        );
    }

    const offset = (currentPage - 1) * pageSize;
    const teams = await league.getTeams(offset, pageSize, city);
    const [menuTeams, cities] = await Promise.all([
        league.getAllTeams(),
        league.getCities()
    ]);
    const pages = [];

    for (let number = 1; number <= totalPages; number++) {
        pages.push({
            number,
            active: number === currentPage,
            url: city
                ? getFilteredUrl(city, number, originPage)
                : `/index/${number}`
        });
    }

    res.render('index', {
        teams: teams,
        allTeams: menuTeams,
        hasTeams: totalTeams > 0,
        pages,
        currentPage,
        hasPrevious: currentPage > 1,
        previousUrl: city
            ? getFilteredUrl(city, currentPage - 1, originPage)
            : `/index/${currentPage - 1}`,
        hasNext: currentPage < totalPages,
        nextUrl: city
            ? getFilteredUrl(city, currentPage + 1, originPage)
            : `/index/${currentPage + 1}`,
        cities: cities.map(value => ({
            value,
            selected: value === city
        })),
        allCitiesSelected: !city,
        filterActive: Boolean(city),
        selectedCity: city || '',
        originPage,
        emptyTeamsMessage: city
            ? `No hay equipos registrados en ${city}.`
            : 'No hay equipos registrados.'
    });
}

// Normalize form values before server-side validation.
function readText(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function readOptionalNumber(value, defaultValue = 0) {
    if (value === undefined || value === '') {
        return defaultValue;
    }

    return typeof value === 'string' ? Number(value) : NaN;
}

function isIntegerInRange(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max;
}

// Rubric 7, 15, 18, 25, 29: share player parsing and validation for creation/editing.
function parsePlayerForm(body = {}) {
    const player = {
        name: readText(body.name),
        nationality: readText(body.nationality),
        age: Number(readText(body.age)),
        position: readText(body.position),
        matches: readOptionalNumber(body.matches),
        goals: readOptionalNumber(body.goals),
        assists: readOptionalNumber(body.assists)
    };

    if (!player.name || !player.nationality) {
        return { error: 'Rellena el nombre y la nacionalidad del jugador.' };
    }
    if (!isIntegerInRange(player.age, 1, 120)) {
        return { error: 'La edad debe ser un número entero entre 1 y 120.' };
    }
    const positions = ['goalkeeper', 'defender', 'midfielder', 'forward'];
    if (!positions.includes(player.position)) {
        return { error: 'Selecciona una posición válida para el jugador.' };
    }
    if (![player.matches, player.goals, player.assists].every(
        value => isIntegerInRange(value, 0, Number.MAX_SAFE_INTEGER)
    )) {
        return { error: 'Los partidos, goles y asistencias deben ser números enteros no negativos.' };
    }

    return { player };
}

// Rubric 8, 28: render the shared error view with a return link.
function renderFormError(res, message, returnUrl, status = 400) {
    return res.status(status).render('error', {
        message,
        returnUrl,
        returnLabel: 'Volver al formulario'
    });
}
router.get('/', (req, res) => {
    res.redirect('/index/1');
});

router.get('/index', (req, res) => {
    res.redirect('/index/1');
});

// Rubric 4: find a team by name and open its detail page.
router.get('/search', async (req, res) => {
    const searchTerm = (req.query.searchTerm ?? '').trim();

    if (!searchTerm) {
        return res.redirect('/index/1');
    }

    const team = await league.findTeamByName(searchTerm);

    if (team) {
        return res.redirect(`/team/${team._id}`);
    }

    return res.status(404).render('error', {
        message: `No se encontró el equipo "${searchTerm}".`,
        returnUrl: '/index/1',
        returnLabel: 'Volver al inicio'
    });
});


router.get('/index/:page', async (req, res) => {
    const requestedPage = Number(req.params.page);

    if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
        return res.redirect('/index/1');
    }

    return renderIndex(res, null, requestedPage, requestedPage);
});

// Rubric 5: apply the selected city while preserving pagination.
router.get('/filter', async (req, res) => {
    const city = readText(req.query.city);
    const requestedPage = Number(req.query.page ?? 1);
    const requestedOriginPage = Number(req.query.originPage ?? 1);
    const originPage =
        Number.isSafeInteger(requestedOriginPage) && requestedOriginPage > 0
            ? requestedOriginPage
            : 1;

    if (!city) {
        return res.redirect(`/index/${originPage}`);
    }

    if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
        return res.redirect(getFilteredUrl(city, 1, originPage));
    }

    return renderIndex(res, city, requestedPage, originPage);
});
// Rubric 6, 29: open the shared team form for a new team.
router.get('/teamForm', async (req, res) => {
    const positions = [];
    const menuData = await getMenuData();

    for (let number = 1; number <= 20; number++) {
        positions.push({ number, selected: false });
    }

    res.render('teamForm', {
        positions,
        ...menuData
    });
});

router.get('/checkTeamName', async (req, res) => {
    const name = readText(req.query.name);
    const excludedId = readText(req.query.id);

    if (!name) {
        return res.json({ exists: false });
    }

    const validExcludedId = /^[a-f\d]{24}$/i.test(excludedId) ? excludedId : undefined;
    const existingTeam = await league.findTeamByName(name, validExcludedId);

    res.json({ exists: Boolean(existingTeam) });
});

// Rubric 6-7, 13, 19, 20, 27, 29: validate, save and confirm team creation/editing.
router.post('/saveTeam', league.upload.single('image'), async (req, res) => {
    const teamId = readText(req.body.id);
    const wantsJson = req.headers.accept?.includes('application/json');
    let previousTeam = null;
    async function showError(message, status = 400) {
        if (req.file) {
            await league.discardUploadedImage(req.file);
        }

        if (wantsJson) {
            return res.status(status).json({ error: message });
        }

        return renderFormError(
            res,
            message,
            previousTeam
                ? `/team/${teamId}/edit`
                : '/teamForm',
            status
        );
    }

    if (teamId) {
        if (!/^[a-f\d]{24}$/i.test(teamId)) {
            return showError('El identificador del equipo es incorrecto.');
        }

        previousTeam = await league.getTeam(teamId);

        if (!previousTeam) {
            return showError('El equipo no existe.', 404);
        }
    }

    const teamName = readText(req.body.name);
    const city = readText(req.body.city);
    const president = readText(req.body.president);
    const stadium = readText(req.body.stadium);
    const description = readText(req.body.description);
    const foundationDate = readText(req.body.foundationDate);
    const fact = readText(req.body.fact);

    const points = readOptionalNumber(req.body.points);
    const seasons = readOptionalNumber(req.body.seasons);
    const leagueTitles = readOptionalNumber(req.body.leagueTitles);
    const bestPosition = readOptionalNumber(
        req.body.bestPosition,
        null
    );

    // Rubric 10: an existing team can be saved without a crest.
    if (!req.file && !previousTeam) {
        return showError('Selecciona una imagen para el escudo.');
    }

    if (!teamName || !city || !president || !stadium || !foundationDate) {
        return showError(
            'Rellena el nombre, la ciudad, el presidente, el estadio y la fecha.'
        );
    }

    if (!/^\p{Lu}/u.test(teamName)) {
        return showError('El nombre del equipo debe empezar por mayúscula.');
    }

    const parsedDate = new Date(`${foundationDate}T00:00:00Z`);
    const today = new Date().toISOString().slice(0, 10);

    const validDate =
        /^\d{4}-\d{2}-\d{2}$/.test(foundationDate) &&
        !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === foundationDate &&
        foundationDate <= today;

    if (!validDate) {
        return showError(
            'Introduce una fecha de fundación válida que no sea futura.'
        );
    }

    if (description.length < 10 || description.length > 1000) {
        return showError('La biografía debe tener entre 10 y 1000 caracteres.');
    }

    if (!isIntegerInRange(points, 0, 150)) {
        return showError('Los puntos deben ser un número entero entre 0 y 150.');
    }

    if (!isIntegerInRange(seasons, 0, 200)) {
        return showError(
            'Las temporadas deben ser un número entero entre 0 y 200.'
        );
    }

    if (!isIntegerInRange(leagueTitles, 0, 200)) {
        return showError(
            'Las ligas ganadas deben ser un número entero entre 0 y 200.'
        );
    }

    if (
        bestPosition !== null &&
        !isIntegerInRange(bestPosition, 1, 20)
    ) {
        return showError('La mejor posición debe estar entre 1 y 20.');
    }

    const existingTeam = await league.findTeamByName(teamName, teamId);

    if (existingTeam) {
        return showError('Ya existe otro equipo con ese nombre.', 409);
    }

    // Rubric 10: apply removal only after validation. A new image takes priority.
    let crestFilename = previousTeam?.crestFilename ?? null;
    if (req.body.removeCrest === 'true') crestFilename = null;
    if (req.file) crestFilename = req.file.filename;

    const newTeam = {
        name: teamName,
        city: city,
        foundationDate: foundationDate,
        president: president,
        stadium: stadium,
        description: description,
        points: points,
        position: 0,
        seasons: seasons,
        leagueTitles: leagueTitles,
        bestPosition: bestPosition,
        fact: fact,
        crestFilename,
    };

    const savedId = await league.saveTeam(newTeam, teamId || undefined);

    if (!savedId) {
        return showError('El equipo ya no existe.', 404);
    }

    const message = previousTeam
        ? 'El equipo se ha actualizado correctamente.'
        : 'El equipo se ha creado correctamente.';
    const returnUrl = `/team/${savedId}`;

    if (wantsJson) {
        return res.json({
            id: String(savedId),
            message,
            returnUrl
        });
    }

    const menuData = await getMenuData();

    return res.render('confirmation', {
        message,
        returnUrl,
        returnLabel: 'Ver equipo',
        ...menuData
    });
});
// Rubric 10: send the crest associated with the requested team.
router.get('/team/:id/image', async (req, res) => {
    const team = await league.getTeam(req.params.id);

    if (!team || !team.crestFilename) {
        return res.status(404).send('Imagen no encontrada');
    }

    res.sendFile(team.crestFilename, {
        root: league.UPLOADS_FOLDER
    });
});

// Rubric 9-10, 14: load the team detail and its related players.
router.get('/team/:id', async (req, res) => {
    const team = await league.getTeam(req.params.id);
    if (!team) {
        return res.status(404).send('Equipo no encontrado');
    }
    const hasPlayers = team.players.length !== 0;
    const menuData = await getMenuData();
    res.render('team', {
        team: getTeamView(team),
        ...menuData,
        hasPlayers
    });
});


router.get('/team/:id/players', async (req, res) => {
    const team = await league.getTeam(req.params.id);

    if (!team) {
        return res.status(404).send("Equipo no encontrado.");
    }

    res.render('players', {
        team: getTeamView(team),
        hasPlayers: team.players.length > 0,
    });
});

// Rubric 15, 29: reuse the same player-saving handler.
router.post('/newPlayer/:id', savePlayer);

// Rubric 11, 20: delete the team and show the shared confirmation.
router.post('/team/:id/delete', async (req, res) => {
    const team = await league.deleteTeam(req.params.id);

    if (!team) {
        return res.status(404).render('error', {
            message: 'El equipo no existe.',
            returnUrl: '/index/1',
            returnLabel: 'Volver al listado'
        });
    }

    const menuData = await getMenuData();

    res.render('confirmation', {
        message: 'El equipo se ha eliminado correctamente.',
        returnUrl: '/index/1',
        returnLabel: 'Volver al listado',
        ...menuData
    });
});

// Rubric 12, 29: prefill the shared team form and select its current best position.
router.get('/team/:id/edit', async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
        return renderFormError(
            res,
            'El identificador del equipo es incorrecto.',
            '/index/1'
        );
    }

    const team = await league.getTeam(req.params.id);

    if (!team) {
        return renderFormError(
            res,
            'El equipo no existe.',
            '/index/1',
            404
        );
    }

    const positions = [];

    for (let number = 1; number <= 20; number++) {
        positions.push({
            number,
            selected: number === Number(team.bestPosition)
        });
    }

    const menuData = await getMenuData();
    res.render('teamForm', {
        team: team,
        editing: true,
        positions,
        ...menuData
    });
});

// Rubric 8, 28: use the shared error page for upload and request errors.
router.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    console.error(error);

    // AJAX requests need JSON so the form can show the error in its modal.
    if (req.path === '/saveTeam' && req.headers.accept?.includes('application/json')) {
        if (league.isUploadError(error)) {
            return res.status(400).json({ error: 'No se ha podido procesar el archivo. Revisa el campo del escudo.' });
        }
        return res.status(500).json({ error: 'Ha ocurrido un error al guardar el equipo. Inténtalo de nuevo.' });
    }

    const returnUrl = req.path.startsWith('/newPlayer/')
        ? '/index/1'
        : '/teamForm';

    if (league.isUploadError(error)) {
        return renderFormError(
            res,
            'No se ha podido procesar el archivo. Revisa el campo del escudo.',
            returnUrl
        );
    }

    return renderFormError(
        res,
        'Ha ocurrido un error al procesar la petición. Comprueba los datos e inténtalo de nuevo.',
        returnUrl,
        500
    );
});

// Rubric 16, 20: delete a player and display confirmation.
router.post('/deletePlayer/:teamId/:playerId', async (req, res) => {
    const teamId = req.params.teamId;
    const playerId = req.params.playerId;
    const deleted = await league.deletePlayer(teamId, playerId);
    if (!deleted.matchedCount || !deleted.modifiedCount) {
        return res.status(404).json({ message: 'El jugador no existe.' });
    }
    if (req.get('accept')?.includes('application/json')) {
        return res.json({ message: 'El jugador se ha borrado correctamente.' });
    }
    res.render('confirmation', {
        message: 'El jugador se ha borrado correctamente.',
        returnUrl: `/team/${teamId}`,
        returnLabel: 'Volver al equipo'
    });
});

// Rubric 17, 29: prefill the existing player form within the team detail.
router.post('/editPlayerForm/:teamId/:playerId', async (req, res) => {
    const teamId = req.params.teamId;
    const playerId = req.params.playerId;

    const team = await league.getTeam(teamId);
    if (!team) {
        return res.status(404).json({ message: 'El equipo no existe.' });
    }
    const player = team.players.find(
        player => player._id.toString() === playerId
    );
    if (!player) {
        return res.status(404).json({ message: 'El jugador no existe.' });
    }
    if (req.get('accept')?.includes('application/json')) {
        return res.json({ teamId, player });
    }
    const menuData = await getMenuData();
    res.render('team', {
        isGoalkeeper: player.position === 'goalkeeper',
        isDefender: player.position === 'defender',
        isMidfielder: player.position === 'midfielder',
        isForward: player.position === 'forward',
        team: getTeamView(team),
        ...menuData,
        hasPlayers: true,
        player,
        editingPlayer: true
    });
});

// Rubric 7, 15, 18, 20, 25, 27, 29: validate and save new/edited players.
async function savePlayer(req, res) {
    const teamId = req.params.teamId || req.params.id;
    const playerId = req.params.playerId;

    if (!/^[a-f\d]{24}$/i.test(teamId) ||
        (playerId && !/^[a-f\d]{24}$/i.test(playerId))) {
        
            return res.status(400).json({
            valid: false,
            message: "El identificador del equipo o jugador es incorrecto."
            });        
    }

    const { player, error } = parsePlayerForm(req.body);
    
    if (error) {
            return res.status(400).json({
            valid: false,
            message: error
        });    
    }

    const result = playerId
        ? await league.updatePlayer(teamId, playerId, player)
        : await league.addPlayer(teamId, player);

    if (result.matchedCount === 0) {
        return res.status(404).json({
            valid: false,
            message: "El equipo o jugador ya no existe."
        });    
    }

    return res.json({
        valid: true,
        message: playerId
            ? "El jugador se ha editado correctamente."
            : "El jugador se ha añadido correctamente."
    });
}

router.get('/loadMore', async (req, res) => {
    const loadRequests = Number(req.query.requests) || 0;
    const city = req.query.city || null;
    const pageSize = 6;
    const newTeams = await league.getTeams(loadRequests * pageSize, pageSize, city);
    res.json({ newTeams });
});

router.post(['/savePlayer/:teamId/:playerId', '/savePlayer/:teamId/'], savePlayer);
