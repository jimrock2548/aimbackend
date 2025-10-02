import fs from 'fs'
import { Elysia, t } from "elysia";
import crypto from 'crypto'
import path from 'path'

const app = new Elysia().get("/", () => "Hello Elysia")
  .get('/:name', ({ params, set }) => {
    const fileName = params.name

    const file = fs.readFileSync(path.join(__dirname, `../data/${fileName}`))
    const extension = fileName.split('.').pop()?.toLowerCase() ?? 'application/octet-stream'

    set.headers['Content-Type'] = `image/${extension}`

    return file
  })
  .post('/upload', async ({ body }) => {
    const file = body.file
    const fileBuffer = Buffer.from(await file.arrayBuffer())

    const extension = file.name?.split('.').pop()
    const fileName = `${crypto.randomBytes(16).toString('hex')}.${extension}`

    fs.writeFileSync(path.join(__dirname, `../data/${fileName}`), fileBuffer)

    return { statusCode: 200, message: 'File uploaded successfully' }
  }, {
		body: t.Object({
			file: t.File()
		})
	}).listen(4000);

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
