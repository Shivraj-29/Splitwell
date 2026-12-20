const router = require('express').Router();
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { requireMember } = require('../middleware/group');
const { createGroupSchema, addMemberSchema, expenseSchema, settlementSchema } = require('../validators/schemas');
const groups = require('../controllers/groupController');
const expenses = require('../controllers/expenseController');
const balances = require('../controllers/balanceController');

router.use(auth); // every group route needs a logged-in user

router.post('/', validate(createGroupSchema), groups.create);
router.get('/', groups.list);
router.get('/:groupId', requireMember, groups.get);
router.post('/:groupId/members', requireMember, validate(addMemberSchema), groups.addMember);

router.get('/:groupId/expenses', requireMember, expenses.list);
router.post('/:groupId/expenses', requireMember, validate(expenseSchema), expenses.create);
router.put('/:groupId/expenses/:expenseId', requireMember, validate(expenseSchema), expenses.update);
router.delete('/:groupId/expenses/:expenseId', requireMember, expenses.remove);

router.get('/:groupId/balances', requireMember, balances.balances);
router.get('/:groupId/settlements', requireMember, balances.listSettlements);
router.post('/:groupId/settlements', requireMember, validate(settlementSchema), balances.createSettlement);
module.exports = router;
