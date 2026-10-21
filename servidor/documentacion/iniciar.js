// Arranque de Swagger UI. Va en un archivo aparte porque la política de seguridad de contenido (CSP) no admite scripts en línea.
window.ui = SwaggerUIBundle({
  url: "/openapi.yaml",
  dom_id: "#swagger-ui",
  docExpansion: "list",
  defaultModelsExpandDepth: 0,
  tryItOutEnabled: false,
});
