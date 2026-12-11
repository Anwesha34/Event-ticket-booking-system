import { Router } from 'express';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth';
import type { BookingService } from '../services/bookingService';
import { EventService, parsePositiveIntId, type SearchEventsQuery } from '../services/eventService';

/**
 * Creates the Express router for `/api/events/*` endpoints.
 */
export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService,
): Router {
  const router = Router();

  router.get('/', (req: AuthenticatedRequest, res, next) => {
    try {
      const includePast = req.query.includePast === 'true' && req.user?.role === 'admin';
      const events = eventService.listUpcomingEvents(includePast);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  });

  router.get('/search', (req, res, next) => {
    try {
      const query: SearchEventsQuery = {
        name: typeof req.query.name === 'string' ? req.query.name : undefined,
        venue: typeof req.query.venue === 'string' ? req.query.venue : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        minPrice: typeof req.query.minPrice === 'string' ? req.query.minPrice : undefined,
        maxPrice: typeof req.query.maxPrice === 'string' ? req.query.maxPrice : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
      };
      const events = eventService.searchEvents(query);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', requireAdmin, (req, res, next) => {
    try {
      const event = eventService.createEvent(req.body);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  });

  router.put('/:id', requireAdmin, (req, res, next) => {
    try {
      const eventId = parsePositiveIntId(String(req.params.id), 'event ID');
      const event = eventService.updateEvent(eventId, req.body);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:id', requireAdmin, (req, res, next) => {
    try {
      const eventId = parsePositiveIntId(String(req.params.id), 'event ID');
      eventService.deleteEvent(eventId);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/book', (req: AuthenticatedRequest, res, next) => {
    try {
      const eventId = parsePositiveIntId(String(req.params.id), 'event ID');
      const booking = bookingService.bookTickets(req.user!.id, eventId, req.body);
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/add-seats', requireAdmin, (req, res, next) => {
    try {
      const eventId = parsePositiveIntId(String(req.params.id), 'event ID');
      const event = eventService.addSeats(eventId, req.body);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
