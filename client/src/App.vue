<template>
  <main>
    <section aria-labelledby="title">
      <div class="banner">
        <img src="./assets/logo.png" alt="SuDu AI" width="144" />
      </div>
      <div class="caption">
        <h1 id="title">Production orders</h1>
        <span>In development</span>
      </div>
    </section>
  </main>
</template>

<style scoped>
main {
  display: grid;
  min-height: 100svh;
  place-items: center;
  padding: 1rem;
}

section {
  width: min(100%, 40rem);
  padding: 0.75rem;
  border: 1px solid #06390c1a;
  border-radius: 1.5rem;
  background: var(--surface);
}

.banner {
  display: grid;
  place-items: center;
  min-height: clamp(12rem, 32vw, 18rem);
  border-radius: 1rem;
  background: linear-gradient(#06390c40, #06390c40), url('./assets/login-banner.jpg') center / cover;
}

img {
  filter: brightness(0) invert(1);
}

.caption,
span {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.caption {
  flex-wrap: wrap;
  justify-content: space-between;
  padding: 1.5rem 0.75rem 0.75rem;
}

h1 {
  margin: 0;
  font-size: clamp(1.5rem, 4vw, 2rem);
  letter-spacing: -0.04em;
}

span {
  font-size: 0.875rem;
  font-weight: 500;
}

span::before {
  content: '';
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--accent);
}
</style>
