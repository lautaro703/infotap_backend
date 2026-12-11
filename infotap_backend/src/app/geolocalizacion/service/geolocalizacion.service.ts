import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import axios from 'axios';

export interface ResultadoGeolocalizacion {
  barrioMapa: string;
  latitud: number;
  longitud: number;
  fuente: 'nominatim' | 'gemini';
}

@Injectable()
export class GeolocalizacionService {
  private readonly logger = new Logger(GeolocalizacionService.name);
  private readonly gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  private readonly cache = new Map<string, ResultadoGeolocalizacion | null>();
  private ultimaConsultaNominatim = 0;

  /** Nominatim permite como máximo 1 consulta por segundo; si se supera responde 429 o bloquea. */
  private async esperarTurnoNominatim() {
    const espera = this.ultimaConsultaNominatim + 1100 - Date.now();
    if (espera > 0) {
      await new Promise((resolve) => setTimeout(resolve, espera));
    }
    this.ultimaConsultaNominatim = Date.now();
  }

  async obtenerCoordenadas(
    barrio: string,
    ciudad: string,
    provincia: string,
  ): Promise<ResultadoGeolocalizacion | null> {
    const clave = `${barrio}|${ciudad}|${provincia}`.toUpperCase();
    if (this.cache.has(clave)) {
      return this.cache.get(clave) ?? null;
    }

    if (!barrio || barrio.trim().toUpperCase() === 'SIN ESPECIFICAR') {
      this.cache.set(clave, null);
      return null;
    }
    const desdeNominatim = await this.buscarEnNominatim(barrio, ciudad, provincia);
    if (desdeNominatim) {
      this.cache.set(clave, desdeNominatim);
      return desdeNominatim;
    }
    this.logger.warn(
      `Nominatim no devolvió coordenadas para "${barrio}, ${ciudad}, ${provincia}". Usando Gemini como respaldo.`,
    );
    let desdeGemini: ResultadoGeolocalizacion | null = null;
    try {
      desdeGemini = await this.buscarConGemini(barrio, ciudad, provincia);
    } catch (error) {
      this.logger.warn(`Gemini no pudo geolocalizar ${barrio}: ${error}`);
    }

    // Solo se cachean los aciertos: un fallo (timeout, límite de Nominatim, error de Gemini)
    // no debe impedir que se vuelva a intentar en la próxima carga.
    if (desdeGemini) {
      this.cache.set(clave, desdeGemini);
    }
    return desdeGemini;
  }

  private async buscarEnNominatim(
    barrio: string,
    ciudad: string,
    provincia: string,
  ): Promise<ResultadoGeolocalizacion | null> {
    try {
      const consulta = [barrio, ciudad, provincia, 'Argentina']
        .filter((parte) => parte && parte.trim().toUpperCase() !== 'SIN ESPECIFICAR')
        .join(', ');

      await this.esperarTurnoNominatim();
      const respuesta = await axios.get(
        'https://nominatim.openstreetmap.org/search',
        {
          params: {
            q: consulta,
            format: 'jsonv2',
            limit: 1,
            countrycodes: 'ar',
          },
          headers: {
            'User-Agent': 'InfoTap/1.0 (soporte@infotap.local)',
          },
          timeout: 8000,
        },
      );

      if (!Array.isArray(respuesta.data) || respuesta.data.length === 0) {
        return null;
      }

      const latitud = Number(respuesta.data[0].lat);
      const longitud = Number(respuesta.data[0].lon);

      if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) {
        return null;
      }

      return {
        barrioMapa: barrio.trim().toUpperCase(),
        latitud,
        longitud,
        fuente: 'nominatim',
      };
    } catch (error) {
      this.logger.error('Error en Nominatim:', error);
      return null;
    }
  }

  private async buscarConGemini(
    barrio: string,
    ciudad: string,
    provincia: string,
  ): Promise<ResultadoGeolocalizacion | null> {
    try {
      const respuesta = await this.gemini.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `
          Ubicá el barrio dentro de su ciudad y provincia en Argentina.
          Si el barrio ingresado corresponde o se ubica dentro de otro barrio conocido de esa ciudad (por ejemplo, "LAS ROSAS" -> "BARRIO CASONAS"), indicá ese nombre en "barrioMapa" en MAYÚSCULAS.
          Devolvé latitud y longitud aproximadas del centro de ese barrio en Argentina.

          Datos:
          - Barrio: "${barrio}"
          - Ciudad: "${ciudad}"
          - Provincia: "${provincia}"

          Respondé ÚNICAMENTE con este JSON:
          {
            "barrioMapa": "NOMBRE DEL BARRIO",
            "latitud": -31.428,
            "longitud": -62.082
          }
        `,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const data = JSON.parse(respuesta.text || '{}');
      const latitud = Number(data.latitud);
      const longitud = Number(data.longitud);

      if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) {
        return null;
      }

      return {
        barrioMapa:
          typeof data.barrioMapa === 'string' && data.barrioMapa.trim()
            ? data.barrioMapa.trim().toUpperCase()
            : barrio.trim().toUpperCase(),
        latitud,
        longitud,
        fuente: 'gemini',
      };
    } catch (error) {
      this.logger.error('Error en respaldo de Gemini:', error);
      return null;
    }
  }
}