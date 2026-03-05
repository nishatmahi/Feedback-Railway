import { Router, Request, Response } from 'express';
import { configureEmailNotifications, getEmailConfig } from '../services/emailService';

const router = Router();

router.post('/', (req: Request, res: Response) => {
  const { teamEmails } = req.body;
  if (!teamEmails || typeof teamEmails !== 'object') {
    return res.status(400).json({ error: 'teamEmails object required' });
  }
  configureEmailNotifications(teamEmails);
  res.json({ message: 'Email config saved!', config: getEmailConfig() });
});

router.get('/', (_req: Request, res: Response) => {
  res.json(getEmailConfig());
});

export default router;
