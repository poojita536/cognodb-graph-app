import './styles.css';

const app = document.getElementById('app');

app.innerHTML = `
  <div class="shell">
    <header class="hero">
      <div>
        <p class="eyebrow">Graph database application</p>
        <h1>Community Connections Explorer</h1>
        <p class="subtitle">Discover how neighborhoods, services, and local initiatives interconnect.</p>
      </div>
      <button id="refresh" class="primary">Refresh insights</button>
    </header>

    <section class="grid">
      <article class="card">
        <h2>Neighborhood overview</h2>
        <div id="overview" class="loading">Loading…</div>
      </article>
      <article class="card">
        <h2>Start from a place</h2>
        <input id="place" placeholder="Try: Downtown" />
        <button id="search" class="primary">Explore</button>
        <div id="result" class="result"></div>
        <div id="path" class="result"></div>
      </article>
    </section>
  </div>
`;

const refreshButton = document.getElementById('refresh');
const searchButton = document.getElementById('search');
const placeInput = document.getElementById('place');
const overview = document.getElementById('overview');
const result = document.getElementById('result');
const path = document.getElementById('path');

async function loadOverview() {
  overview.innerHTML = '<div class="loading">Loading insights…</div>';
  try {
    const response = await fetch('/api/overview');
    if (!response.ok) throw new Error('Overview request failed');
    const data = await response.json();
    overview.innerHTML = `
      <p><strong>${data.communityCount}</strong> communities</p>
      <p><strong>${data.serviceCount}</strong> services and programs</p>
      <p><strong>${data.connectionCount}</strong> meaningful relationships</p>
      <p>${data.highlight}</p>
    `;
  } catch (error) {
    overview.innerHTML = '<p class="error">Unable to reach the graph service right now.</p>';
  }
}

async function runExploration() {
  const name = placeInput.value.trim();
  if (!name) {
    result.innerHTML = '<p class="error">Please enter a place name.</p>';
    return;
  }
  result.innerHTML = '<div class="loading">Tracing the network…</div>';
  path.innerHTML = '<div class="loading">Running a two-hop traversal…</div>';
  try {
    const [exploreResponse, pathResponse] = await Promise.all([
      fetch(`/api/explore?name=${encodeURIComponent(name)}`),
      fetch(`/api/path?name=${encodeURIComponent(name)}`)
    ]);
    if (!exploreResponse.ok || !pathResponse.ok) throw new Error('Graph request failed');
    const data = await exploreResponse.json();
    const pathData = await pathResponse.json();
    result.innerHTML = `
      <h3>${data.name}</h3>
      <p>${data.summary}</p>
      <ul>
        ${data.related.map((item) => `<li>${item}</li>`).join('')}
      </ul>
    `;
    path.innerHTML = `
      <h3>Two-hop insight</h3>
      <p>${pathData.summary}</p>
      <ul>
        ${pathData.paths.map((item) => `<li>${item.name} (${item.hops} hop${item.hops > 1 ? 's' : ''})</li>`).join('')}
      </ul>
    `;
  } catch (error) {
    result.innerHTML = '<p class="error">Could not explore this community right now.</p>';
    path.innerHTML = '<p class="error">The traversal query could not be completed.</p>';
  }
}

refreshButton.addEventListener('click', loadOverview);
searchButton.addEventListener('click', runExploration);
placeInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') runExploration();
});

loadOverview();
