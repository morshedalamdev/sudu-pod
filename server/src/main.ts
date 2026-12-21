import { app } from './app.ts'

const port = Number(process.env.PORT ?? 3100)

app.listen(port, '127.0.0.1', () => {
  console.log(`Express listening at http://127.0.0.1:${port}`)
})
