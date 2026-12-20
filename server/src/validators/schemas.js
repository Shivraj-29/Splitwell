const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});
const googleSchema = z.object({
  credential: z.string().min(1, 'Google credential is required'),
});
const createGroupSchema = z.object({ name: z.string().trim().min(1, 'Group name is required').max(60) });
const addMemberSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email') });

const expenseSchema = z
  .object({
    description: z.string().trim().min(1, 'Description is required').max(100),
    amount: z.number().int('Amount must be in whole paise').positive('Amount must be greater than 0'),
    paidBy: objectId,
    splitType: z.enum(['equal', 'custom']),
    participants: z.array(objectId).optional(),
    splits: z.array(z.object({ user: objectId, share: z.number().int().nonnegative() })).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.splitType === 'equal' && !d.participants?.length)
      ctx.addIssue({ code: 'custom', path: ['participants'], message: 'Select at least one participant' });
    if (d.splitType === 'custom' && !d.splits?.length)
      ctx.addIssue({ code: 'custom', path: ['splits'], message: 'Provide at least one share' });
  });

const settlementSchema = z.object({
  from: objectId,
  to: objectId,
  amount: z.number().int().positive('Amount must be greater than 0'),
});

module.exports = { registerSchema, loginSchema, googleSchema, createGroupSchema, addMemberSchema, expenseSchema, settlementSchema };
