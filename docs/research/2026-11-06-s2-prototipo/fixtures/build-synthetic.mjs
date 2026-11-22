// Genera los CVs sintéticos del spike S2. Personas y empresas ficticias; dominios reservados (example.com, ejemplo.com.ar no se usa).
// node fixtures/build-synthetic.mjs  → escribe fixtures/*.json
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const r = (start, end, current = false) => ({ start, end, current });
const bl = (prefix, texts) => texts.map((text, i) => ({ id: `${prefix}b${i + 1}`, text }));
const g = (id, name, skills) => ({ id, name, skills: skills.map((s, i) => ({ id: `${id}-${i}`, name: s })) });

// Español, largo (3 páginas con v1 en A4): seis puestos, siglas con símbolos y palabras con «fi», «fl» y «ff».
const esLargo = {
  meta: { lang: "es", source: "sintético" },
  content: {
    schemaVersion: 1,
    contact: {
      fullName: "Ana Sofía Ejemplo Núñez",
      headline: "Desarrolladora backend semi-senior",
      email: "ana.ejemplo+cv@example.com",
      phone: "+54 9 11 5555-0100",
      location: "Córdoba, Argentina",
      links: [
        { id: "lnk-1", label: "LinkedIn", url: "https://www.linkedin.com/in/ana-sofia-ejemplo-nunez-0000000000" },
        { id: "lnk-2", label: "GitHub", url: "https://github.com/ana-ejemplo" },
      ],
    },
    summary: { id: "sum", text: "Desarrolladora backend con cinco años de experiencia en C#, .NET y Node.js. Me interesa la eficiencia de los flujos de datos, la planificación de capacidad y construir servicios confiables. Trabajé con equipos de staff reducido, oficinas distribuidas y procesos offline." },
    experience: [
      { id: "x1", company: "Fintech Ejemplo S.A.", role: "Desarrolladora backend semi-senior", location: "Córdoba (híbrido)", dates: r("2024-03", null, true),
        bullets: bl("x1", [
          "Migré la conciliación de pagos de un monolito en .NET Framework 4.8 a servicios en .NET 8 y C# 12, con eficiencia de costos del 30 %.",
          "Diseñé flujos de eventos con Kafka y outbox transaccional; la planificación de particiones bajó la latencia p95 de 900 ms a 180 ms.",
          "Escribí la guía de revisión de código del equipo y acompañé a dos personas en su primer año.",
          "Configuré K8s (Kubernetes) con Helm y Argo CD para cuatro servicios; despliegues confiables sin ventana de mantenimiento.",
        ]) },
      { id: "x2", company: "Logística Ficticia SRL", role: "Desarrolladora backend", location: "Remoto", dates: r("2022-01", "2024-02"),
        bullets: bl("x2", [
          "Construí una API REST en Node.js y TypeScript para seguimiento de envíos, con 40 millones de pedidos por mes.",
          "Reemplacé consultas N+1 por cargas por lote y bajé el uso de CPU de PostgreSQL a la mitad.",
          "Implementé autenticación con OAuth 2.0 y OpenID Connect para clientes B2B.",
        ]) },
      { id: "x3", company: "Startup de salud Ejemplo", role: "Desarrolladora full stack", location: "Buenos Aires", dates: r("2021-02", "2021-12"),
        bullets: bl("x3", [
          "Desarrollé el portal de turnos en React y la API en Express, con pruebas de punta a punta en Playwright.",
          "Agregué un modo offline con service workers para consultorios con conectividad inestable.",
          "Documenté los flujos de alta de pacientes y su verificación con el equipo de staff médico.",
        ]) },
      { id: "x4", company: "Consultora Ejemplo", role: "Desarrolladora C++ (pasantía)", location: "Córdoba", dates: r("2020-03", "2020-12"),
        bullets: bl("x4", [
          "Optimicé un módulo de C++17 de procesamiento de imágenes con SIMD; 3,2 veces más rápido en el caso típico.",
          "Escribí pruebas con GoogleTest y las integré al pipeline de Jenkins.",
          "Este bullet es deliberadamente largo para probar cómo se parte un párrafo extenso entre líneas y páginas: describe la refactorización de un sistema heredado de facturación electrónica con integración a los web services de AFIP, la definición de contratos con los equipos de producto y finanzas, la planificación de una migración en etapas sin tiempo fuera de servicio, la observabilidad con OpenTelemetry y la capacitación de las personas que iban a mantenerlo.",
        ]) },
      { id: "x5", company: "Universidad Ejemplo", role: "Ayudante de cátedra, Algoritmos y Estructuras de Datos", dates: r("2019-03", "2021-12"),
        bullets: bl("x5", [
          "Preparé guías de ejercicios en Python y C, y corregí trabajos prácticos de 120 estudiantes por cuatrimestre.",
          "Armé un juez automático con Docker para correr las entregas de forma aislada.",
        ]) },
      { id: "x6", company: "Comercio Ficticio", role: "Soporte técnico", location: "Villa María", dates: r("2018-01", "2019-02"),
        bullets: bl("x6", [
          "Atendí incidencias de hardware y software de 30 puestos de oficina.",
          "Automaticé respaldos con scripts de PowerShell y documenté el procedimiento de recuperación.",
          "Coordiné con proveedores la renovación de licencias de Microsoft Office.",
        ]) },
    ],
    education: [
      { id: "e1", institution: "Universidad Ejemplo", degree: "Ingeniería en Sistemas de Información", dates: r("2016", "2021"),
        bullets: bl("e1", ["Promedio 8,2. Proyecto final: planificador de turnos con programación por restricciones."]) },
    ],
    projects: [
      { id: "p1", name: "cv-ats-lint", url: "https://github.com/ana-ejemplo/cv-ats-lint", dates: r("2025", "2025"),
        technologies: ["Go", "pdfium", "GitHub Actions"],
        bullets: bl("p1", ["Herramienta de línea de comandos que verifica la capa de texto y el orden de lectura de un PDF."]) },
    ],
    skills: [
      g("s1", "Lenguajes", ["C#", "C++", "TypeScript", "JavaScript", "Python", "Go", "SQL"]),
      g("s2", "Plataformas", [".NET 8", "ASP.NET Core", "Node.js", "Express", "React", "Next.js"]),
      g("s3", "Infraestructura", ["Docker", "K8s (Kubernetes)", "Helm", "Argo CD", "AWS", "Terraform", "CI/CD"]),
      g("s4", "Datos", ["PostgreSQL", "SQL Server", "Kafka", "Redis"]),
    ],
    languages: [{ id: "l1", language: "Español", level: "nativo" }, { id: "l2", language: "Inglés", level: "avanzado (C1)" }],
    certifications: [
      { id: "c1", name: "AWS Certified Developer – Associate", issuer: "Amazon Web Services", date: "2024-06", url: "https://www.credly.com/badges/00000000-0000-0000-0000-000000000000" },
      { id: "c2", name: "Certified Kubernetes Application Developer (CKAD)", issuer: "The Linux Foundation", date: "2023-11" },
    ],
    customSections: [
      { id: "cs1", title: "Voluntariado", items: [
        { id: "cs1i1", title: "Mentora", subtitle: "Programa de inclusión digital Ejemplo", dates: r("2022", null, true),
          bullets: bl("cs1i1", ["Acompaño a estudiantes de secundaria en su primer proyecto web."]) },
      ] },
    ],
  },
};

// Inglés, junior: dos pasantías, entra en una página.
const enJunior = {
  meta: { lang: "en", source: "synthetic" },
  content: {
    schemaVersion: 1,
    contact: {
      fullName: "Mateo Example",
      headline: "Junior Software Engineer",
      email: "mateo.example@example.com",
      phone: "+54 9 351 555-0199",
      location: "Rosario, Argentina (open to remote)",
      links: [{ id: "lnk-1", label: "GitHub", url: "https://github.com/mateo-example" }],
    },
    summary: { id: "sum", text: "Final-year Computer Science student with two internships in backend development. Comfortable with Java, Spring Boot and React; interested in reliable, efficient data workflows." },
    experience: [
      { id: "x1", company: "Example Payments Inc.", role: "Backend Engineering Intern", location: "Remote (US team)", dates: r("2025-06", "2025-12"),
        bullets: bl("x1", [
          "Built a Spring Boot service that reconciles card settlements; covered with JUnit 5 and Testcontainers.",
          "Reduced a nightly batch job from 40 to 12 minutes by streaming files instead of loading them in memory.",
          "Wrote the on-call runbook for the service and presented it to the team.",
        ]) },
      { id: "x2", company: "Fictional Studio", role: "Frontend Intern", location: "Rosario", dates: r("2024-07", "2024-12"),
        bullets: bl("x2", [
          "Implemented accessible form components in React and TypeScript (WCAG 2.2 AA).",
          "Added Playwright end-to-end tests to the CI/CD pipeline in GitHub Actions.",
        ]) },
    ],
    education: [
      { id: "e1", institution: "Example National University", degree: "B.Sc. in Computer Science", dates: r("2021", null, true),
        bullets: bl("e1", ["GPA 8.9/10. Teaching assistant for Operating Systems."]) },
    ],
    projects: [
      { id: "p1", name: "flight-offline", url: "https://github.com/mateo-example/flight-offline", dates: r("2025", "2025"),
        technologies: ["Kotlin", "Room", "WorkManager"],
        bullets: bl("p1", ["Android app that syncs boarding passes for offline use; 1.2k installs."]) },
    ],
    skills: [
      g("s1", "Languages", ["Java", "Kotlin", "TypeScript", "C", "SQL"]),
      g("s2", "Frameworks & tools", ["Spring Boot", "React", "Node.js", "Docker", "Git", "GitHub Actions"]),
    ],
    languages: [{ id: "l1", language: "Spanish", level: "Native" }, { id: "l2", language: "English", level: "Advanced (C1)" }],
    certifications: [],
    customSections: [],
  },
};

// Contenido hostil para la prueba de seguridad de la vista previa (no se usa en los chequeos de parseo).
// Simula texto pegado por el usuario o una sugerencia del LLM salida de una oferta con instrucciones inyectadas.
const xss = structuredClone(enJunior);
xss.meta.source = "synthetic-xss";
xss.content.contact.fullName = `Mateo <img src=x onerror="(parent.__pwned=parent.__pwned||[]).push('img-onerror')">`;
xss.content.summary.text = `Summary </style><script>(parent.__pwned=parent.__pwned||[]).push('script-tag')</script> end.`;
xss.content.experience[0].bullets[0].text = `"><svg onload="(parent.__pwned=parent.__pwned||[]).push('svg-onload')"></svg>`;
xss.content.contact.links = [{ id: "lnk-x", label: "x", url: "javascript:(parent.__pwned=parent.__pwned||[]).push('js-url')" }];
xss.content.projects[0].bullets[0].text = `<img src="http://canary.invalid/leak.png"> remote image`;

for (const [name, cv] of Object.entries({ "sintetico-es-largo": esLargo, "sintetico-en-junior": enJunior, "sintetico-xss": xss })) {
  writeFileSync(join(here, `${name}.json`), JSON.stringify(cv, null, 2) + "\n");
}
