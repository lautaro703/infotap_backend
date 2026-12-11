import { Collection, Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { CiudadEntity } from "../../ciudad/infrastructure/ciudad.entity";
import { ParticipanteEntity } from "../../participantes/infrastructure/participantes.entity";

// Postgres devuelve las columnas DECIMAL como string ("-31.4000000"); se convierten a number.
const decimalANumero = {
    to: (valor: number | null) => valor,
    from: (valor: string | null) => (valor === null || valor === undefined ? null : Number(valor)),
};

@Entity('barrio')

export class BarrioEntity{
    @PrimaryGeneratedColumn()
    id:number;

    @Column()
    nombre:string;

    @Column({type: 'decimal', precision:10,scale:7,nullable:true, transformer: decimalANumero})
    latitud:number | null;

    @Column({type: 'decimal', precision:10,scale:7,nullable:true, transformer: decimalANumero})
    longitud:number | null;

    @ManyToOne(()=>CiudadEntity, (ciudad)=>ciudad.barrio)
    ciudad:CiudadEntity;

    @OneToMany(()=>ParticipanteEntity,(participante)=>participante.barrio)
    participante:ParticipanteEntity[];
}