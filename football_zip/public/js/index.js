// Rubric 2: continue from the page and filter already rendered by the server.
const trigger = document.getElementById('scrollTrigger');
const city = trigger.dataset.city;
let loadRequests = Number(trigger.dataset.page) - 1;
let hasMore = trigger.dataset.hasNext === 'true';
let isLoading = false;

async function loadMore(city) {
    if (isLoading || !hasMore) return;

    const indicator = document.getElementById('loadingIndicator');
    const teams = document.getElementById('teams');

    isLoading = true;
    indicator.classList.remove('hidden');

    try {
        const nextRequest = loadRequests + 1;
        const response = await fetch(
            `/loadMore?requests=${nextRequest}&city=${encodeURIComponent(city)}`
        );

        if (!response.ok) {
            throw new Error('Failed to load teams');
        }

        const newTeamsData = await response.json();

        for (let i = 0; i < newTeamsData.newTeams.length; i++) {
            const team = newTeamsData.newTeams[i];
            const crestImg = team.crestFilename
                ? `<img src="/team/${team._id}/image" alt="Escudo de ${team.name}" width="112" height="112">`
                : '';
            teams.innerHTML += `<div class="col-xs-12 col-sm-6 col-md-4">
                                <a class="team" href="/team/${team._id}">
                                    ${crestImg}
                                    <h3>${team.name}</h3>
                                    <p>Posición: ${team.position}</p>
                                    <p>Puntos: ${team.points}</p>
                                </a>
                            </div>`;
        }

        loadRequests = nextRequest;

        // A partial page means there are no more teams to load.
        if (newTeamsData.newTeams.length < 6) {
            hasMore = false;
            observer.unobserve(trigger);
        }
        // Check the marker again after adding cards, even on a tall screen.
        else {
            observer.unobserve(trigger);
            observer.observe(trigger);
        }
    } catch (error) {
        console.error('Failed to load teams:', error);
    } finally {
        indicator.classList.add('hidden');
        isLoading = false;
    }
}

const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
        loadMore(city);
    }
}, {
    rootMargin: '100px'
});

if (hasMore) {
    observer.observe(trigger);
}
