import { Router } from 'express';
import { signup, login, rotateTokens, logout, promoteUser } from '../controllers/auth';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { authLimiter } from '../middleware/rateLimiter';

const router = Router();

/**
 * @openapi
 * /auth/signup:
 *   post:
 *     summary: Register a new employee user
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - fullName
 *               - employeeCode
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               fullName:
 *                 type: string
 *               employeeCode:
 *                 type: string
 *     responses:
 *       201:
 *         description: Created
 */
router.post('/signup', signup);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     summary: Log in an existing user
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 */
router.post('/login', authLimiter, login);

/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     summary: Rotate access and refresh tokens
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 */
router.post('/refresh', rotateTokens);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     summary: Revoke a refresh token and log out
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 */
router.post('/logout', logout);

/**
 * @openapi
 * /auth/promote:
 *   post:
 *     summary: Promote an employee's system role (Admin only)
 *     tags:
 *       - Auth
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - employeeId
 *               - newRole
 *             properties:
 *               employeeId:
 *                 type: string
 *               newRole:
 *                 type: string
 *                 enum: [ADMIN, ASSET_MANAGER, DEPARTMENT_HEAD, EMPLOYEE]
 *     responses:
 *       200:
 *         description: Success
 */
router.post('/promote', authenticate, authorize('USER_ROLE_PROMOTION'), promoteUser);

export default router;
