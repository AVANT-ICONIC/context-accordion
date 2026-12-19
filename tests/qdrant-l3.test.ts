import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { AccordionComposer } from '../src/composer'
import type { AgentConfig, TaskContext, EmbeddingProvider, VectorStoreConfig } from '../src/types'

const agent: AgentConfig = {
  id: 'builder',
  identity: 'You are a senior software engineer with expertise in TypeScript and React.',
  maxTokens: 4000,
}

const task: TaskContext = {
  id: 'task-001',
  title: 'Build user authentication',
  description: 'Implement JWT-based authentication with refresh tokens.',
  priority: 'high',
  type: 'feature',
  requirements: [
    'User registration with email verification',
    'Login with JWT tokens',
    'Refresh token rotation',
    'Logout with token invalidation',
  ],
}

const QDRANT_URL = process.env.QDRANT_URL

describe('Qdrant L3 Archive Integration', () => {
  // Skip all tests in this suite if QDRANT_URL is not set
  const describeOrSkip = QDRANT_URL ? describe : describe.skip

  describeOrSkip('L3 archive retrieval when Qdrant is available', () => {
    let mockEmbeddingProvider: EmbeddingProvider
    let vectorStore: VectorStoreConfig
    let composer: AccordionComposer

    beforeEach(() => {
      mockEmbeddingProvider = {
        embed: vi.fn().mockResolvedValue(new Array(1536).fill(0.1)),
      }

      vectorStore = {
        url: QDRANT_URL!,
        collection: 'tasks',
      }

      composer = new AccordionComposer({
        vectorStore,
        embeddingProvider: mockEmbeddingProvider,
      })
    })

    it('indexes a task and retrieves it at L3 archive tier', async () => {
      // Index a prior task
      const priorTaskId = 'prior-task-123'
      const priorTaskContent = 'Implemented OAuth2 authentication with Google and GitHub providers'
      const priorTaskTitle = 'Add OAuth2 authentication'

      await composer.index({
        taskId: priorTaskId,
        content: priorTaskContent,
        metadata: {
          title: priorTaskTitle,
          type: 'feature',
        },
      })

      // Small delay to ensure indexing is complete
      await new Promise(resolve => setTimeout(resolve, 500))

      // Now compose with includePriorTasks to trigger L3 retrieval
      const bundle = await composer.compose(agent, task, {
        includePriorTasks: true,
        priorTaskLimit: 3,
      })

      // Assert archive tier is present
      const archivePacket = bundle.packets.find(p => p.tier === 'archive')
      expect(archivePacket).toBeDefined()
      expect(archivePacket?.content).toContain('Similar Past Tasks')
      expect(archivePacket?.content).toContain(priorTaskTitle)
      expect(archivePacket?.content).toContain('OAuth2')
    })
  })

  it('skips L3 test with clear reason when QDRANT_URL is not set', () => {
    if (!QDRANT_URL) {
      console.log('SKIP: QDRANT_URL environment variable not set — skipping L3 Qdrant integration test')
      expect(true).toBe(true) // placeholder assertion for skip visibility
    } else {
      // This branch runs when QDRANT_URL IS set (covered by the describeOrSkip block above)
      expect(QDRANT_URL).toBeTruthy()
    }
  })
})