import mongoose, { Schema, Document } from 'mongoose';
import { MemoryItem } from '../../types/index.js';

export interface IMemoryDocument extends Document {
  id: string;
  userId: string;
  key: string;
  value: string;
  source: string;
  confidence: number;
  createdAt: number;
}

const MemorySchema: Schema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: 'default_user', index: true },
    key: { type: String, required: true },
    value: { type: String, required: true },
    source: { type: String, default: 'user_defined' },
    confidence: { type: Number, default: 1.0 },
    createdAt: { type: Number, default: () => Date.now() }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

export const MemoryModel = mongoose.model<IMemoryDocument>('Memory', MemorySchema);
