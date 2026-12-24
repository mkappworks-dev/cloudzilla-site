// Install snippets shared by the landing page and /docs. `copy` goes to the clipboard;
// `html` is pre-highlighted markup injected with set:html, so literal braces never meet Astro's `{ }`.

// Start and migrate are separate so the placeholders get edited before the first one runs.
export const DOCKER_START = {
  copy: `docker run -d --name cloudzilla \\
  -p 8080:8080 -p 2222:2222 \\
  -v cloudzilla_data:/data \\
  -e CZ_DATABASE_DSN=postgres://cz:secret@your-postgres-host:5432/cloudzilla?sslmode=disable \\
  -e CZ_SERVER_BASE_URL=https://git.example.com \\
  -e CZ_AUTH_JWT_SECRET=replace-with-a-long-random-string \\
  ghcr.io/mkappworks-dev/cloudzilla-app:v0.10.0`,
  html: `<span class="c-prompt">$</span> docker run <span class="c-flag">-d</span> <span class="c-flag">--name</span> cloudzilla <span class="c-flag">\\</span>
    <span class="c-flag">-p</span> 8080:8080 <span class="c-flag">-p</span> 2222:2222 <span class="c-flag">\\</span>
    <span class="c-flag">-v</span> cloudzilla_data:/data <span class="c-flag">\\</span>
    <span class="c-flag">-e</span> CZ_DATABASE_DSN=<span class="c-str">postgres://cz:secret@your-postgres-host:5432/cloudzilla?sslmode=disable</span> <span class="c-flag">\\</span>
    <span class="c-flag">-e</span> CZ_SERVER_BASE_URL=<span class="c-str">https://git.example.com</span> <span class="c-flag">\\</span>
    <span class="c-flag">-e</span> CZ_AUTH_JWT_SECRET=<span class="c-str">replace-with-a-long-random-string</span> <span class="c-flag">\\</span>
    ghcr.io/mkappworks-dev/cloudzilla-app:v0.10.0`,
};

export const DOCKER_MIGRATE = {
  copy: 'docker exec -it cloudzilla /app/cz-admin migrate',
  html: '<span class="c-prompt">$</span> docker exec <span class="c-flag">-it</span> cloudzilla /app/cz-admin migrate',
};

export const COMPOSE = {
  copy: `services:
  cloudzilla:
    image: ghcr.io/mkappworks-dev/cloudzilla-app:v0.10.0
    ports: ["8080:8080", "2222:2222"]
    volumes: ["cloudzilla_data:/data"]
    environment:
      CZ_DATABASE_DSN: postgres://cz:secret@db:5432/cloudzilla?sslmode=disable
      CZ_SERVER_BASE_URL: https://git.example.com
      CZ_AUTH_JWT_SECRET: replace-with-a-long-random-string
      CZ_AUTH_COOKIE_SECURE: "true"
      CZ_SECURITY_SECRET_KEY: replace-with-at-least-32-random-bytes
    depends_on: [db]
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_USER: cz
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: cloudzilla
    volumes: ["czdata:/var/lib/postgresql"]
volumes:
  czdata:
  cloudzilla_data:`,
  html: `<span class="c-comment">services:</span>
  cloudzilla:
    image: ghcr.io/mkappworks-dev/cloudzilla-app:v0.10.0
    ports: [<span class="c-str">"8080:8080"</span>, <span class="c-str">"2222:2222"</span>]
    volumes: [<span class="c-str">"cloudzilla_data:/data"</span>]
    environment:
      CZ_DATABASE_DSN: <span class="c-str">postgres://cz:secret@db:5432/cloudzilla?sslmode=disable</span>
      CZ_SERVER_BASE_URL: <span class="c-str">https://git.example.com</span>
      CZ_AUTH_JWT_SECRET: <span class="c-str">replace-with-a-long-random-string</span>
      CZ_AUTH_COOKIE_SECURE: <span class="c-str">"true"</span>
      CZ_SECURITY_SECRET_KEY: <span class="c-str">replace-with-at-least-32-random-bytes</span>
    depends_on: [db]
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_USER: cz
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: cloudzilla
    volumes: [<span class="c-str">"czdata:/var/lib/postgresql"</span>]
volumes:
  czdata:
  cloudzilla_data:`,
};

export const FROM_SOURCE = {
  copy: `git clone https://github.com/mkappworks-dev/cloudzilla-app.git
cd cloudzilla-app
make build   # produces dist/cloudzilla (server) and dist/cz-admin (admin)

export CZ_DATABASE_DSN=postgres://localhost/cloudzilla?sslmode=disable
export CZ_AUTH_JWT_SECRET=replace-with-a-long-random-string
./dist/cz-admin migrate   # apply migrations once
./dist/cloudzilla               # start the server on :8080`,
  html: `<span class="c-prompt">$</span> git clone https://github.com/mkappworks-dev/cloudzilla-app.git
<span class="c-prompt">$</span> cd cloudzilla-app
<span class="c-prompt">$</span> make build   <span class="c-comment"># produces dist/cloudzilla (server) and dist/cz-admin (admin)</span>

<span class="c-prompt">$</span> export CZ_DATABASE_DSN=<span class="c-str">postgres://localhost/cloudzilla?sslmode=disable</span>
<span class="c-prompt">$</span> export CZ_AUTH_JWT_SECRET=<span class="c-str">replace-with-a-long-random-string</span>
<span class="c-prompt">$</span> ./dist/cz-admin migrate   <span class="c-comment"># apply migrations once</span>
<span class="c-prompt">$</span> ./dist/cloudzilla               <span class="c-comment"># start the server on :8080</span>`,
};
