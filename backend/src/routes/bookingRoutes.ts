import { Router } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import type { BookingService } from '../services/bookingService';
import { parsePositiveIntId } from '../services/eventService';

/**
 * Creates the Express router for `/api/bookings/*` endpoints.
 */
export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get('/me', (req: AuthenticatedRequest, res, next) => {
    try {
      const bookings = bookingService.getUserBookings(req.user!.id);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/cancel', (req: AuthenticatedRequest, res, next) => {
    try {
      const bookingId = parsePositiveIntId(String(req.params.id), 'booking ID');
      const booking = bookingService.cancelBooking(bookingId, req.user!.id);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
