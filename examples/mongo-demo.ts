import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { MongoClient, type ObjectId } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server-core'

type ChecklistItem = { title: string; done: boolean }

type ReleaseNote = {
  _id: ObjectId
  projectId: ObjectId
  title: string
  status: 'draft' | 'in_review' | 'published'
  checklist: ChecklistItem[]
}

type Project = { _id: ObjectId; name: string }

const configuredUri = process.env.MONGODB_URI
const temporaryServer = configuredUri
  ? null
  : await MongoMemoryServer.create({
      binary: { downloadDir: fileURLToPath(new URL('../node_modules/.cache/mongodb-binaries/', import.meta.url)) },
      instance: { ip: '127.0.0.1' },
    })

try {
  const client = new MongoClient(configuredUri ?? temporaryServer!.getUri(), { serverSelectionTimeoutMS: 5000 })

  try {
    await client.connect()

    const db = client.db('launchpad_mongo_demo')
    await db.command({ ping: 1 })

    const projects = db.collection<Omit<Project, '_id'>>('projects')
    const releaseNotes = db.collection<Omit<ReleaseNote, '_id'>>('release_notes')

    const { insertedId: projectId } = await projects.insertOne({ name: 'Orbital Studio (Mongo demo)' })
    const { insertedId: noteId } = await releaseNotes.insertOne({
      projectId,
      title: 'Mobile navigation',
      status: 'draft',
      checklist: [
        { title: 'Check small screens', done: true },
        { title: 'Review navigation labels', done: false },
      ],
    })

    const result = await releaseNotes.updateOne(
      { _id: noteId, projectId, status: 'draft' },
      {
        $set: { status: 'in_review' },
      }
    )

    const note = await releaseNotes.findOne({ _id: noteId, projectId })
    assert.equal(result.modifiedCount, 1)
    assert.equal(note?.status, 'in_review')

    console.log('Database:', db.databaseName)
    console.log('Collections: projects, release_notes')
    console.dir(note, { depth: null })
    console.log('Verified: connect, insert, update, read.')
  } finally {
    await client.close()
  }
} finally {
  await temporaryServer?.stop()
}
