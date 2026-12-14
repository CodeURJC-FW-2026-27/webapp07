let loadRequests = 0;

async function loadMore(){
    loadRequests++;
    const teams = document.getElementById('teams');
    const newTeams = await fetch(`/loadMore?requests=${loadRequests}`);
    const newTeamsData = await newTeams.json();

    for (let i = 0; i < newTeamsData.newTeams.length; i++) {
        const team = newTeamsData.newTeams[i];
        teams.innerHTML += `<div class="col-xs-12 col-sm-6 col-md-4">
                                <a class="team" href="/team/${team._id}">
                                    <img src="/team/${team._id}/image" alt="Escudo de ${team.name}" width="112" height="112">
                                    <h3>${team.name}</h3>
                                    <p>Posición: ${team.position}</p>
                                    <p>Puntos: ${team.points}</p>
                                </a>
                            </div>`;
    }    
}

const trigger = document.getElementById('scrollTrigger');

const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
        loadMore();
    }
}, {
    rootMargin: '100px'
});

if (trigger) {
    observer.observe(trigger);
}