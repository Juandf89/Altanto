"""Configuración por variables de entorno (.env en desarrollo, secretos en producción)."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "dev"  # dev | staging | prod
    # Producción: mysql+pymysql://usuario:clave@127.0.0.1:3306/operador_legislativo?charset=utf8mb4 (D13-21).
    # SQLite solo para desarrollo y pruebas.
    database_url: str = "sqlite:///./dev.db"
    redis_url: str | None = None
    timezone: str = "America/Bogota"
    cors_origins: str = ""  # lista separada por comas

    # --- Límite de solicitudes anónimas por IP (RF-AUT-02) ---
    # Valores iniciales: los fija el Backend y se ajustan con la operación de la beta (H-31).
    rate_limit_general_por_min: int = 60
    rate_limit_costoso_por_min: int = 10  # exportación y documentos
    rate_limit_captura_por_min: int = 5  # captura bajo demanda
    # IPs de proxies de confianza (el servidor web del VPS). Solo de ellos se acepta X-Forwarded-For.
    trusted_proxies: str = ""

    # --- Captura bajo demanda (RF-ING-10, D13-12) ---
    # Umbral de vigencia: si el proyecto ya está en la base con una captura más reciente, se devuelve
    # lo guardado y no se vuelve a extraer. Propuesta del contrato: 24 h (por confirmar, plan §8).
    captura_vigencia_horas: int = 24
    captura_max_concurrentes: int = 2  # protege a los portales (H-31)
    captura_max_en_cola: int = 10  # por encima de esto se responde 503
    captura_candado_seg: int = 300  # Redis evita capturas simultáneas del mismo proyecto

    # --- Registro de eventos (RF-CMP-01, RF-CMP-06, D13-15) ---
    # A los N días se anonimiza la IP (se pone en NULL); el resto del registro se conserva.
    ip_anonimizar_dias: int = 30

    # --- Condiciones de uso por fuente (D13-16, RF-ING-09) ---
    # Fuentes (separadas por comas: senado, camara) cuyas condiciones de reutilización ya constan.
    # Solo de ellas se habilitan la exportación y la descarga de documentos. Vacío = ninguna.
    fuentes_condiciones_registradas: str = ""

    # --- Calendario (D13-19) ---
    # Fechas adicionales (AAAA-MM-DD, separadas por comas) en que la tarea programada no corre.
    # Los festivos nacionales se calculan por regla (app/festivos.py).
    dias_sin_corrida_extra: str = ""

    # --- Scraping (RF-ING-03, 05, 09) ---
    # OQ-26 decidido el 14-oct-2026: solo proyectos en trámite de la legislatura actual (palanca L1).
    alcance_proyectos: str = "en_tramite"  # todos | en_tramite
    scraper_user_agent: str = "OperadorLegislativoBot/0.1 (+contacto por definir)"
    scraper_delay_seg: float = 2.0
    scraper_timeout_seg: int = 20
    scraper_reintentos: int = 3
    scraper_respetar_robots: bool = True
    scrapers_config_dir: str = "scrapers/config"

    # --- Documentos (RF-CON-06) ---
    documentos_dir: str = "data/documentos"
    documentos_max_bytes: int = 30 * 1024 * 1024
    documentos_max_por_corrida: int = 200

    # --- Alerta interna de fallo (RF-ALT-06): canal por definir ---
    alerta_interna_webhook_url: str | None = None

    # --- Exportación masiva (RF-CON-07) ---
    export_max_filas: int = 100_000

    @property
    def fuentes_habilitadas_lista(self) -> set[str]:
        return {f.strip() for f in self.fuentes_condiciones_registradas.split(",") if f.strip()}

    @property
    def trusted_proxy_list(self) -> list[str]:
        return [p.strip() for p in self.trusted_proxies.split(",") if p.strip()]

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
