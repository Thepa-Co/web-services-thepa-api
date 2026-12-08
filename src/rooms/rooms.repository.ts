import { pool, type Queryable } from "../db/index.js";

export type Room = {
  id: number;
  cinemaId: number;
  name: string;
  width: number;
  height: number;
  createdAt: Date;
};

export type RoomWrite = {
  cinemaId: number;
  name: string;
  width: number;
  height: number;
};

const ROOM_COLUMNS = "id, cinema_id, name, width, height, created_at";

type RoomRow = {
  id: number;
  cinema_id: number;
  name: string;
  width: number;
  height: number;
  created_at: Date;
};

function toRoom(row: RoomRow): Room {
  return {
    id: row.id,
    cinemaId: row.cinema_id,
    name: row.name,
    width: row.width,
    height: row.height,
    createdAt: row.created_at,
  };
}

export async function cinemaExists(cinemaId: number, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("SELECT 1 FROM cinemas WHERE id = $1", [cinemaId]);
  return rowCount === 1;
}

export async function findRoomsByCinema(cinemaId: number, db: Queryable = pool): Promise<Room[]> {
  const { rows } = await db.query<RoomRow>(
    `SELECT ${ROOM_COLUMNS} FROM rooms WHERE cinema_id = $1 ORDER BY id`,
    [cinemaId],
  );
  return rows.map(toRoom);
}

export async function findRoomById(id: number, db: Queryable = pool): Promise<Room | null> {
  const { rows } = await db.query<RoomRow>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE id = $1`, [id]);
  return rows[0] ? toRoom(rows[0]) : null;
}

export async function insertRoom(room: RoomWrite, db: Queryable = pool): Promise<Room> {
  const { rows } = await db.query<RoomRow>(
    `INSERT INTO rooms (cinema_id, name, width, height)
     VALUES ($1, $2, $3, $4)
     RETURNING ${ROOM_COLUMNS}`,
    [room.cinemaId, room.name, room.width, room.height],
  );
  return toRoom(rows[0]);
}

// Seul le nom est modifiable : la taille est figée une fois la salle créée
export async function renameRoomById(id: number, name: string, db: Queryable = pool): Promise<Room | null> {
  const { rows } = await db.query<RoomRow>(
    `UPDATE rooms SET name = $2 WHERE id = $1 RETURNING ${ROOM_COLUMNS}`,
    [id, name],
  );
  return rows[0] ? toRoom(rows[0]) : null;
}

export async function deleteRoomById(id: number, db: Queryable = pool): Promise<boolean> {
  const { rowCount } = await db.query("DELETE FROM rooms WHERE id = $1", [id]);
  return rowCount === 1;
}
