import { Router, Request, Response } from 'express';
import { Feedback } from '../models/Feedback';
import { analyzeFeedback } from '../services/llmService';
import { sendFeedbackNotification } from '../services/emailService';
import { z } from 'zod';

const router = Router();

const CreateFeedbackSchema = z.object({
  name:    z.string().min(1, 'Name is required').max(100),
  email:   z.string().email('Invalid email'),
  message: z.string().min(10, 'Message must be at least 10 characters').max(5000),
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { name, category, priority, sentiment, team, status, page = '1', limit = '20' } = req.query;
    const filter: Record<string, unknown> = {};
    if (name)      filter.name      = { $regex: name,      $options: 'i' };
    if (category)  filter.category  = { $regex: category,  $options: 'i' };
    if (priority)  filter.priority  = priority;
    if (sentiment) filter.sentiment = sentiment;
    if (team)      filter.team      = { $regex: team,      $options: 'i' };
    if (status)    filter.status    = status;

    const pageNum  = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip     = (pageNum - 1) * limitNum;

    const [feedbacks, total] = await Promise.all([
      Feedback.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Feedback.countDocuments(filter),
    ]);

    res.json({ feedbacks, pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch feedbacks' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const parsed = CreateFeedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
    }
    const { name, email, message } = parsed.data;
    const analysis = await analyzeFeedback(name, message);
    const feedback = new Feedback({ name, email, message, ...analysis });
    await feedback.save();
    sendFeedbackNotification(feedback).catch(console.error);
    res.status(201).json(feedback);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create feedback' });
  }
});

router.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    if (!['open', 'in_progress', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const feedback = await Feedback.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!feedback) return res.status(404).json({ error: 'Not found' });
    res.json(feedback);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const feedback = await Feedback.findByIdAndDelete(req.params.id);
    if (!feedback) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});

export default router;
