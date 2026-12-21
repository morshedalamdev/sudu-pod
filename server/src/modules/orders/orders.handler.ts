import type { RequestHandler } from 'express'

// HTTP boundary. Validate requests, pass the authenticated actor to the service
// on writes, and translate the result into a response.
export interface OrderHandler {
  list: RequestHandler
  create: RequestHandler
  updateStatus: RequestHandler
}
