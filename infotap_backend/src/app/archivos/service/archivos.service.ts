import { Injectable, NotFoundException, BadRequestException} from '@nestjs/common';
import { PostgresArchivoRepository } from '../infrastructure/postgres.archivos.repository';
import { ArchivoEntity } from '../infrastructure/archivos.entity';
import { GetArchivoQuery } from './dtos/get.archivos.query';
import { DeleteArchivoCommand } from './dtos/delete.archivos.command';
import { PostArchivoCommand } from './dtos/post.archivos.command';
import { archivoPropi } from '../domain/entity/archivos';
import * as XLSX from 'xlsx';
import { GeneroService } from '../../genero/service/genero.service';
import { BarriosService } from '../../barrios/service/barrios.service';
import { CiudadService } from '../../ciudad/service/ciudad.service';
import { ParticipantesService } from '../../participantes/service/participantes.service';
import { ProvinciaService } from '../../provincia/service/provincia.service';
import { AnalisisService } from '../../analisis/service/analisis.service';
import { GetAnalisisQuery } from '../../analisis/service/dtos/get.analisis.query';
import { PutAnalisisCommand } from '../../analisis/service/dtos/put.analisis.command';
import { DataSource } from 'typeorm';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class ArchivoService {
    private readonly gemini = new GoogleGenAI({apiKey: process.env.GEMINI_API_KEY});

    constructor(
        private readonly archivoRepository: PostgresArchivoRepository,
        private readonly generoService:GeneroService,
        private readonly barrioService:BarriosService,
        private readonly ciudadService:CiudadService,
        private readonly partcipanteService:ParticipantesService,
        private readonly provinciaService:ProvinciaService,
        private readonly analisisService:AnalisisService,
        private readonly dataSource: DataSource,
    ){}

    findAll(usuarioId:number):Promise<ArchivoEntity[]>{
        return this.archivoRepository.findAllByUsuarioId(usuarioId);
    }

    async findById(query: GetArchivoQuery,usuarioId:number){
        const archivo= await this.archivoRepository.findByIdAndUsuarioId(query.id,usuarioId)
        if (!archivo) throw new NotFoundException('archivo no disponible');
        return archivo;
    }

    async create(command: PostArchivoCommand,usuarioId:number){
        const archivo = new ArchivoEntity();
        Object.assign(archivo, command);
        archivo.usuario = {id:usuarioId} as any;
        return this.archivoRepository.create(archivo);
    }

    async delete(command: DeleteArchivoCommand,usuarioId:number):Promise<void>{
        await this.dataSource.transaction(async (manager)=> {
          const archivo = await manager.findOne(ArchivoEntity,{where:{id:command.id,usuario: {id:usuarioId}},});

          if(!archivo){
            throw new NotFoundException('Archivo no disponible');
          }

          const participantes: {id: number}[]=await manager.query(`SELECT DISTINCT pa."participante_ID" AS id FROM participante_analisis pa INNER JOIN analisis a ON a.id = pa."analisis_ID" WHERE a."archivo_ID" = $1 `,[command.id])

          const idsParticipantes = participantes.map((p)=>Number(p.id));

          await manager.query(`DELETE FROM participante_analisis WHERE "analisis_ID" IN (SELECT id FROM analisis WHERE "archivo_ID" = $1)`,[command.id]);

          await manager.query(`DELETE FROM analisis WHERE "archivo_ID" = $1`,[command.id],)

          await manager.delete(ArchivoEntity, {id:command.id});

          if(idsParticipantes.length>0){await manager.query(`DELETE FROM participante p WHERE p.id = ANY($1::int[]) AND NOT EXISTS ( SELECT 1 FROM participante_analisis pa WHERE pa."participante_ID" = p.id )`,[idsParticipantes],)}
        })
    } 

    private normalizarTexto(valor: unknown): string {
      if (valor === undefined || valor === null) return 'SIN ESPECIFICAR';
      const limpio = String(valor).trim();
      return limpio ? limpio.toUpperCase() : 'SIN ESPECIFICAR';
    }

    private normalizarCorreo(valor: unknown): string {
      if (valor === undefined || valor === null) return 'SIN CORREO';
      const limpio = String(valor).trim();
      if (!limpio || !limpio.includes('@')) return 'SIN CORREO';
      return limpio; 
    }

    private parsearDni(valor: unknown): number | null {
      if (valor === null || valor === undefined) {
        return null;
      }

      let texto = String(valor).trim();

      if (!texto) {
        return null;
      }

      texto = texto.replace(/[.\s-]/g, '');

      if (!/^\d{6,10}$/.test(texto)) {
        return null;
      }

      const dni = Number(texto);

      return Number.isSafeInteger(dni) ? dni : null;
    }

    private parsearEdad(valor: unknown): number | null {
      if (valor === null || valor === undefined) {
        return null;
      }

      const texto = String(valor).trim();

      if (!/^\d{1,3}$/.test(texto)) {
        return null;
      }

      const edad = Number(texto);

      if (edad < 1 || edad > 120) {
        return null;
      }

      return edad;
    }

    private normalizarTelefono(valor: unknown): string {
      if (valor === null || valor === undefined) {
        return 'SIN ESPECIFICAR';
      }

      const original = String(valor).trim();

      if (!original) {
        return 'SIN ESPECIFICAR';
      }

      const prefijo = original.startsWith('+') ? '+' : '';

      const numeros = original.replace(/\D/g, '');

      if (!numeros) {
        return 'SIN ESPECIFICAR';
      }

      return `${prefijo}${numeros}`.slice(0, 20);
    }

    private calcularMediana(numeros: number[]): number {
      if (numeros.length === 0) return 0;
      const ordenados = [...numeros].sort((a, b) => a - b);
      const mitad = Math.floor(ordenados.length / 2);

      if (ordenados.length % 2 !== 0) {
        return ordenados[mitad];
      }
      return Math.round((ordenados[mitad - 1] + ordenados[mitad]) / 2);
    }

    async guardarMetaDatos(data: {
       nombre: string;
       ruta: string;
       mimetype: string;
       usuario_ID: number;
    }) {
    const nuevoArchivo = new archivoPropi(
        Date.now(),
        new Date(),
        data.nombre,
        data.ruta,
        data.mimetype,
        data.usuario_ID,
    );


    const entity = new ArchivoEntity();
    entity.nombre = nuevoArchivo.nombre;
    entity.ruta = nuevoArchivo.ruta;
    entity.mimetype = nuevoArchivo.mimetype;
    entity.fecha_carga = new Date();
    entity.usuario = { id: data.usuario_ID } as any;

  
    return await this.archivoRepository.create(entity);
   }
   
   async leerYParsearExcel(
      fileBuffer: Buffer,
      columnasMapeadas: Array<{
        id: number;
        nombre: string;
        valor: string;
        icono?: string;
      }>,
    ) {
      if (!fileBuffer) {
        throw new BadRequestException(
          'El archivo no existe en el servidor.',
        );
      }

      if (!Array.isArray(columnasMapeadas) || columnasMapeadas.length === 0) {
        throw new BadRequestException(
          'No se recibieron columnas para procesar.',
        );
      }

      const workbook = XLSX.read(fileBuffer, {
        type: 'buffer',
        cellDates: true,
      });

      const primeraHoja = workbook.SheetNames[0];

      if (!primeraHoja) {
        throw new BadRequestException(
          'El archivo no contiene hojas.',
        );
      }

      const worksheet = workbook.Sheets[primeraHoja];

      const matriz = XLSX.utils.sheet_to_json<any[]>(worksheet, {
        header: 1,
        defval: null,
        raw: false,
      });

      if (!matriz.length) {
        throw new BadRequestException(
          'El archivo no contiene datos.',
        );
      }

      const filas = matriz.map((valores, index) => ({
        numero: index + 1,
        valores,
      }));

      const filaEncabezado = this.detectarFilaEncabezado(filas);

      const mapeos = columnasMapeadas
        .filter((columna) => columna?.valor && columna?.nombre)
        .map((columna) => {
          let indiceColumna: number;

          try {
            indiceColumna = XLSX.utils.decode_col(
              columna.valor.trim().toUpperCase(),
            );
          } catch {
            throw new BadRequestException(
              `La columna ${columna.valor} no es válida.`,
            );
          }

          return {
            campo: this.normalizarCampoMapeo(columna.nombre),
            indice: indiceColumna,
          };
        });

      if (!mapeos.length) {
        throw new BadRequestException(
          'No se pudieron identificar las columnas mapeadas.',
        );
      }

      const camposPermitidos = [
        'nombre',
        'apellido',
        'dni',
        'correo',
        'telefono',
        'barrio',
        'ciudad',
        'provincia',
        'edad',
        'sexo',
      ];

      for (const mapeo of mapeos) {
        if (!camposPermitidos.includes(mapeo.campo)) {
          throw new BadRequestException(
            `El campo ${mapeo.campo} no está permitido.`,
          );
        }
      }

      const registros: Record<string, any>[] = [];

      for (let indice = filaEncabezado; indice < matriz.length; indice++) {
        const fila = matriz[indice];

        if (!fila) continue;

        const registro: Record<string, any> = {};

        let tieneDatos = false;

        for (const mapeo of mapeos) {
          const valor = fila[mapeo.indice];

          const limpio =
            valor === null ||
            valor === undefined ||
            String(valor).trim() === ''
              ? null
              : valor;

          registro[mapeo.campo] = limpio;

          if (limpio !== null) {
            tieneDatos = true;
          }
        }

        if (!tieneDatos) {
          continue;
        }

        registros.push(registro);
      }

      if (!registros.length) {
        throw new BadRequestException(
          'No se encontraron participantes con datos.',
        );
      }

      return registros;
    }
    private normalizarCampoMapeo(nombre: string): string {
      const clave = this.normalizarEncabezadoParaDeteccion(nombre);

      const equivalencias: Record<string, string> = {
        nombre: 'nombre',
        nombres: 'nombre',

        apellido: 'apellido',
        apellidos: 'apellido',

        dni: 'dni',
        documento: 'dni',
        numerodedocumento: 'dni',
        nrodocumento: 'dni',

        correo: 'correo',
        email: 'correo',
        mail: 'correo',
        correoelectronico: 'correo',

        telefono: 'telefono',
        celular: 'telefono',
        movil: 'telefono',
        tel: 'telefono',

        barrio: 'barrio',
        vecindario: 'barrio',

        ciudad: 'ciudad',
        localidad: 'ciudad',
        municipio: 'ciudad',

        provincia: 'provincia',
        estado: 'provincia',
        region: 'provincia',

        edad: 'edad',
        sexo: 'sexo',
        genero: 'sexo',
      };

      return equivalencias[clave] ?? clave;
    }
    
    async previaCabecera(file: Express.Multer.File) {
      if (!file || !file.buffer) {
        throw new BadRequestException('No se ha podido procesar el archivo');
      }

      try {
        const workbook = XLSX.read(file.buffer, { type: 'buffer' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        if (!worksheet) {
          throw new BadRequestException('El archivo está vacío.');
        }

        const data = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          defval: ''
        });

        const filas = data.map((valores, index) => ({
          numero: index + 1,
          valores
        }));

        const filaEncabezado = this.detectarFilaEncabezado(filas);

        const encabezados = data[filaEncabezado - 1];

        const cabeceras: Record<string, string> = {};

        encabezados.forEach((celda, index) => {
          if (celda !== null && celda !== undefined && String(celda).trim()) {
            const letraColumna = XLSX.utils.encode_col(index);
            cabeceras[letraColumna] = String(celda).trim();
          }
        });

        return {
          cabeceras,
          filaEncabezado
        };

      } catch (error) {
        if (error instanceof BadRequestException) {
          throw error;
        }

        const mensaje = error instanceof Error ? error.message : String(error);

        throw new BadRequestException(
          'Error al procesar el archivo Excel: ' + mensaje
        );
      }
    }

    async reconocerCabeceras(
      columnas: { letra: string; encabezado: string }[],
    ) {
      console.log('GEMINI: ENTRO AL METODO');
      console.log('COLUMNAS RECIBIDAS:', columnas);


      for (let intento = 0; intento < 3; intento++) {
        try {
          const respuesta = await this.gemini.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: `
              Identificá a qué campo corresponde cada encabezado.

              Campos permitidos:
              nombre, apellido, correo, telefono, dni,
              barrio, ciudad, provincia, edad, sexo.

              Encabezados:
              ${JSON.stringify(columnas)}

              Devolvé únicamente un JSON con este formato:
              [
                {
                  "letra": "C",
                  "campo": "correo"
                }
              ]

              No incluyas encabezados que no puedas reconocer.
            `,
            config: {
              responseMimeType: 'application/json',
            },
          });

          console.log('RESPUESTA ORIGINAL DE GEMINI:', respuesta.text);

          return JSON.parse(respuesta.text || '[]');

        } catch (error) {
          console.error('ERROR DE GEMINI:', error);
          return [];
        }
      }

      return [];
    }

    private normalizarEncabezadoParaDeteccion(valor: unknown): string {
      return String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, '');
    }

    private obtenerCamposReconocidos(): Record<string, string[]> {
      return {
        nombre: ['nombre', 'nombres', 'firstname', 'fname'],
        apellido: ['apellido', 'apellidos', 'lastname', 'lname'],
        dni: ['dni', 'documento', 'numerodedocumento', 'nrodocumento'],
        correo: ['correo', 'correoelectronico', 'email', 'mail', 'e-mail'],
        telefono: ['telefono', 'celular', 'phone', 'movil', 'tel'],
        barrio: ['barrio', 'barrios', 'vecindario'],
        ciudad: ['ciudad', 'localidad', 'municipio'],
        provincia: ['provincia', 'estado', 'region'],
        edad: ['edad', 'anios', 'anos'],
        sexo: ['sexo', 'genero', 'gender']
      };
    }

    private detectarFilaEncabezado(
      filas: Array<{ numero: number; valores: unknown[] }>
    ): number {
      const campos = this.obtenerCamposReconocidos();

      let mejorFila = 0;
      let mejorPuntaje = 0;

      for (const fila of filas) {
        const camposEncontrados = new Set<string>();

        for (const valor of fila.valores) {
          const encabezado = this.normalizarEncabezadoParaDeteccion(valor);

          if (!encabezado) continue;

          for (const [campo, alias] of Object.entries(campos)) {
            if (alias.includes(encabezado)) {
              camposEncontrados.add(campo);
              break;
            }
          }
        }

        const puntaje = camposEncontrados.size;

        if (puntaje > mejorPuntaje) {
          mejorPuntaje = puntaje;
          mejorFila = fila.numero;
        }
      }

      if (mejorPuntaje < 2) {
        throw new BadRequestException(
          'No se pudo identificar automáticamente la fila de encabezados. Verificá que el archivo tenga nombres de columnas reconocibles.'
        );
      }

      console.log('FILA DE ENCABEZADOS DETECTADA:', mejorFila);
      console.log('CANTIDAD DE CAMPOS RECONOCIDOS:', mejorPuntaje);

      return mejorFila;
    }

    async consultaActividad(
      resumenEstadisticas: {
        totalInscriptos: number;
        totalBarrios: number;
        promedioEdad: number;
        barrioFrecuente: string;
        segmentoEtario: string;
        distribucionSexo: string;
        pregunta: string;
        detalleActividades: {
          nombre_actividad: string;
          sexo: string;
          cantidad_personas: number;
        }[];
      }
    ) {
      for (let intento = 0; intento < 3; intento++) {
        try {
          const datosJson = JSON.stringify(resumenEstadisticas, null, 2);

          const respuesta = await this.gemini.models.generateContent({
            model: 'gemini-3.5-flash-lite',

            contents: `
              Analiza los siguientes datos estadísticos del sistema InfoTap:

              ${datosJson}

              Actúa como un analista de datos especializado en actividades
              institucionales y participación de personas.

              Tu objetivo es evaluar el alcance de las actividades a partir
              de los datos disponibles.

              Analiza:
              - Cantidad total de inscriptos.
              - Distribución geográfica por barrios.
              - Promedio de edad y segmento etario predominante.
              - Distribución por sexo.
              - Participación registrada en cada actividad.

              IMPORTANTE:
              - No inventes datos ni porcentajes.
              - No afirmes que las personas asistieron si solamente se dispone
                de información de inscripción.
              - No confundas cantidad de inscriptos con asistencia real.
              - Si los datos no permiten obtener una conclusión, indícalo.
              - Redacta conclusiones claras y útiles para la institución.

              DEVUELVE ÚNICAMENTE UN OBJETO JSON VÁLIDO con esta estructura:

              {
                "resumen": "Diagnóstico general del alcance de las actividades.",
                "observaciones": [
                  "Hallazgo sobre la distribución geográfica.",
                  "Hallazgo sobre edades y distribución por sexo.",
                  "Hallazgo sobre las actividades."
                ],
                "recomendacion": "Estrategia práctica para futuras convocatorias."
              }
            `,

            config: {
              responseMimeType: 'application/json',
            },
          });

          console.log('RESPUESTA ORIGINAL DE GEMINI:', respuesta.text);

          const resultado = JSON.parse(respuesta.text || '{}');

          if (
            typeof resultado.resumen !== 'string' ||
            !Array.isArray(resultado.observaciones) ||
            typeof resultado.recomendacion !== 'string'
          ) {
            throw new Error('Gemini devolvió una estructura JSON incorrecta');
          }

          return resultado;

        } catch (error) {
          console.error(`Error de Gemini. Intento ${intento + 1}:`, error);

          if (intento === 2) {
            throw new Error('No se pudo generar el análisis de la actividad.');
          }
        }
      }
    }

    async actualizarEstado(archivoId: number,estado: string,progreso: number,error?: string) {
      return this.archivoRepository.update(archivoId, {
        estado,
        progreso,
        error: error ?? null,
      });
    }

    async procesarEInsertaAnalisis(usuario_ID: number,fileBuffer: Buffer,id: number,columnasMapeadas: Array<{ id: number; nombre: string; valor: string }>,onProgress?: (progreso: number) => Promise<void>,
    ) {
      const registroAnalizado = await this.leerYParsearExcel(fileBuffer, columnasMapeadas);

      if (!registroAnalizado || registroAnalizado.length === 0) {
        throw new BadRequestException('El archivo excel no contiene datos válidos para procesar');
      }
      console.log('--- REGISTROS PARSEADOS DEL EXCEL ---', registroAnalizado.length);
      let nuevoAnalisis = await this.analisisService.findByArchivoId(id);

      if (!nuevoAnalisis) {
        nuevoAnalisis = await this.analisisService.create(
          {
            archivo: { id } as any,
            archivo_ID: id,
            fecha_analisis: new Date(),
            cantidad_participante: registroAnalizado.length,
          } as any,
          usuario_ID,
        );
      }

      console.log('--- ANÁLISIS REUTILIZADO/CREADO ---', nuevoAnalisis.id);

      try {
        const mapaGeneros: Record<string, string> = {
          F: 'Femenino',
          M: 'Masculino',
          X: 'X',
        };

        const todosLosGeneros = await this.generoService.findAll();
        const generoMap = new Map<string, any>();

        for (const g of todosLosGeneros) {
          if (g.tipo) generoMap.set(g.tipo.toUpperCase(), g);
        }

        const barrioCache = new Map<string, any>();
        const participantesParaGuardar: any[] = [];

        const edadesValidas = registroAnalizado
          .map((reg) => this.parsearEdad(reg.edad))
          .filter((edad): edad is number => edad !== null && edad > 0 && edad <= 120);

        const medianaEdad = this.calcularMediana(edadesValidas);

        let filasProcesadas = 0;
        const totalFilas = registroAnalizado.length;

        console.log('PASO 2: COMIENZO A PROCESAR PARTICIPANTES');

        for (const reg of registroAnalizado) {
          try {
            const valorSexo = reg.sexo || reg.genero || reg.sexo_genero || 'X';
            const tipoSexo = String(valorSexo).toUpperCase().trim();
            const generoNormalizado = mapaGeneros[tipoSexo] || mapaGeneros['X'] || tipoSexo;
            const genero = generoMap.get(generoNormalizado.toUpperCase()) || null;

            const nombre = this.normalizarTexto(reg.nombre || reg.nombres);
            const apellido = this.normalizarTexto(reg.apellido || reg.apellidos);
            const correo = this.normalizarCorreo(reg.correo || reg.email || reg.mail);

            const edadLeida = this.parsearEdad(reg.edad);
            const edadFinal = edadLeida !== null && edadLeida > 0 && edadLeida <= 120? edadLeida: medianaEdad;
            const dniFinal = this.parsearDni(reg.dni ?? reg.documento ?? reg.nro_documento);
            let barrioFinal = null;
            let ciudadFinal = null;
            let provinciaFinal = null;
            const nombreBarrio = this.normalizarTexto(reg.barrio || reg.barrio_nombre);
            const nombreCiudad = this.normalizarTexto(reg.ciudad || reg.localidad);
            const nombreProvincia = this.normalizarTexto(reg.provincia);
            if (nombreProvincia !== 'SIN ESPECIFICAR') {
              provinciaFinal = await this.provinciaService.obtenerPorNombre(nombreProvincia);
            }

            if (nombreCiudad !== 'SIN ESPECIFICAR') {
              ciudadFinal = await this.ciudadService.obtenerOCrear(nombreCiudad,provinciaFinal?.id ?? null);
            }

            if (nombreBarrio !== 'SIN ESPECIFICAR') {
              const cacheKey = [provinciaFinal?.id ?? 'SIN_PROVINCIA',ciudadFinal?.id ?? 'SIN_CIUDAD',nombreBarrio].join('-');
              if (barrioCache.has(cacheKey)) {
                barrioFinal = barrioCache.get(cacheKey);
              } else {
                barrioFinal = await this.barrioService.obtenerOCrear(nombreBarrio,ciudadFinal?.id ?? null);
                barrioCache.set(cacheKey, barrioFinal);
              }
            }

            participantesParaGuardar.push({
              analisis: { id: nuevoAnalisis.id } as any,
              genero: genero ? ({ id: genero.id } as any) : null,
              barrio: barrioFinal ? ({ id: barrioFinal.id } as any) : null,
              ciudad: ciudadFinal ? ({ id: ciudadFinal.id } as any) : null,
              provincia: provinciaFinal ? ({ id: provinciaFinal.id } as any) : null,
              nombre,
              apellido,
              dni: dniFinal,
              correo,
              edad: edadFinal,
              telefono: this.normalizarTelefono(reg.telefono ?? reg.celular ?? reg.movil),
              fecha_creacion: new Date(),
            });

            filasProcesadas++;

            if (onProgress) {
              const progreso = 15 + Math.floor((filasProcesadas / totalFilas) * 35);

              if (filasProcesadas % Math.max(1, Math.floor(totalFilas / 20)) === 0 ||
                  filasProcesadas === totalFilas) {
                await onProgress(Math.min(progreso, 50));
              }
            }
          } catch (error) {
            console.error('Error procesando análisis:', nuevoAnalisis.id, error);
            throw error;
          }
        }

        if (onProgress) await onProgress(50);

        const participantesCreados = [];

        let participantesProcesados = 0;
        const totalParticipantes = participantesParaGuardar.length;

        for (const participanteData of participantesParaGuardar) {
          const dni = participanteData.dni;

          if (!dni) {
            throw new BadRequestException('Se encontró un participante sin DNI valido');
          }

          const existente = await this.partcipanteService.findByDniAndUsuarioId(dni,usuario_ID);

          if (existente) {
            const analisisActuales = existente.analisis ?? [];
            const yaAsociado = analisisActuales.some((analisis) => analisis.id === nuevoAnalisis.id);

            const analisisActualizados = yaAsociado? analisisActuales: [...analisisActuales, nuevoAnalisis];
            const actualizado = await this.partcipanteService.updateForUsuario(
              {
                id: existente.id,
                analisis: analisisActualizados,
                nombre: participanteData.nombre,
                apellido: participanteData.apellido,
                correo: participanteData.correo,
                telefono: participanteData.telefono,
                dni: participanteData.dni,
                edad: participanteData.edad,
                barrio: participanteData.barrio,
                ciudad: participanteData.ciudad,
                provincia: participanteData.provincia,
                genero: participanteData.genero,
              },
              usuario_ID,
            );

            participantesCreados.push(actualizado);
          } else {
            const participanteNuevo = await this.partcipanteService.createForUsuario(
              { ...participanteData, analisis: [nuevoAnalisis] },
              usuario_ID,
            );

            participantesCreados.push(participanteNuevo);
          }

          participantesProcesados++;

          if (onProgress) {
            const progreso =
              50 + Math.floor((participantesProcesados / totalParticipantes) * 45);

            if (
              participantesProcesados % Math.max(1, Math.floor(totalParticipantes / 20)) === 0 ||
              participantesProcesados === totalParticipantes
            ) {
              await onProgress(Math.min(progreso, 95));
            }
          }
        }

        await this.analisisService.update(
          { id: nuevoAnalisis.id } as GetAnalisisQuery,
          { cantidad_participante: participantesCreados.length } as PutAnalisisCommand,
        );

        return {
          mensaje: 'Análisis y participantes guardados exitosamente',
          analisisId: nuevoAnalisis.id,
          totalProcesados: participantesCreados.length,
        };
      }catch (error) {
        console.error('Error procesando análisis:', nuevoAnalisis.id, error);

        try {
          await this.dataSource.query(
            `DELETE FROM participante_analisis WHERE "analisis_ID" = $1`,
            [nuevoAnalisis.id],
          );

          await this.dataSource.query(
            `DELETE FROM analisis WHERE id = $1`,
            [nuevoAnalisis.id],
          );
        } catch (errorLimpieza) {
          console.error(
            'Error eliminando análisis fallido:',
            nuevoAnalisis.id,
            errorLimpieza,
          );
        }

        throw error;
      }
    }
}