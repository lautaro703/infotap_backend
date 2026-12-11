import { Column, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { BarrioEntity } from "../../barrios/infrastructure/barrios.entity";
import { AnalisisEntity } from "../../analisis/infrastructure/analisis.entity";
import { GeneroEntity } from "../../genero/infrastructure/genero.entity";
import { CiudadEntity } from "../../ciudad/infrastructure/ciudad.entity";
import { ProvinciaEntity } from "../../provincia/infrastructure/provincia.entity";

@Entity('participante')
export class ParticipanteEntity{
    @PrimaryGeneratedColumn()
    id:number;

    @Column()
    nombre:string;

    @Column()
    apellido:string;

    @Column({ type: 'integer', nullable:true})
    dni:number| null;

    @Column()
    correo:string;

    @Column({ type: 'integer', nullable:true})
    edad:number | null;

    @Column({ type: 'varchar', length: 20 })
    telefono:string;

    @Column()
    fecha_creacion:Date;

    @ManyToMany(() => AnalisisEntity,(analisis) => analisis.participante)
    @JoinTable({name: 'participante_analisis',
    joinColumn: {name: 'participante_ID',referencedColumnName: 'id'},inverseJoinColumn: {name: 'analisis_ID',referencedColumnName: 'id'}})
    analisis: AnalisisEntity[];

    @ManyToOne(() => BarrioEntity,(barrio) => barrio.participante,{ nullable: true },)
    @JoinColumn({ name: 'barrio_ID' })
    barrio: BarrioEntity | null;

    @ManyToOne(() => GeneroEntity,(genero) => genero.participante,{ nullable: true })
    @JoinColumn({ name: 'genero_ID' })
    genero: GeneroEntity | null;

    @ManyToOne(() => CiudadEntity, {nullable: true})
    @JoinColumn({ name: 'ciudad_ID' })
    ciudad: CiudadEntity | null;

    @ManyToOne(() => ProvinciaEntity, {nullable: true})
    @JoinColumn({ name: 'provincia_ID' })
    provincia: ProvinciaEntity | null;

}