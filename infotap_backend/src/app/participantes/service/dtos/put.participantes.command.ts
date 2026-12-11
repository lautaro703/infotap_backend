import { AnalisisEntity } from "../../../analisis/infrastructure/analisis.entity";
import { BarrioEntity } from "../../../barrios/infrastructure/barrios.entity";
import { CiudadEntity } from "../../../ciudad/infrastructure/ciudad.entity";
import { GeneroEntity } from "../../../genero/infrastructure/genero.entity";
import { ProvinciaEntity } from "../../../provincia/infrastructure/provincia.entity";

export class PutParticipanteCommand {id: number;
  analisis: AnalisisEntity[];
  nombre?: string;
  apellido?: string;
  dni?: number | null;
  correo?: string;
  edad?: number | null;
  telefono?: string;
  barrio?: BarrioEntity | null;
  ciudad?: CiudadEntity | null;
  provincia?: ProvinciaEntity | null;
  genero?: GeneroEntity | null;
}