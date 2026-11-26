import { ToolName } from '../types/index.js';

export interface RiskEvaluation {
  isHighRisk: boolean;
  prompt: string;
  riskLevel: 'medium' | 'high';
}

export class SafetyService {
  private static readonly highRiskKeywords = [
    'send', 'submit', 'order', 'buy', 'pay', 'purchase',
    'delete', 'remove', 'destroy', 'transfer', 'checkout',
    'post', 'publish', 'confirm payment', 'place order',
    'bhejna', 'khareedo', 'hata do', 'delete karo'
  ];

  static evaluateAction(
    toolName: ToolName,
    params: Record<string, unknown>,
    contextText?: string
  ): RiskEvaluation {
    const textTarget = String(params.targetLabel || params.text || params.selector || '').toLowerCase();
    const context = String(contextText || '').toLowerCase();
    const isAutoApply = context.includes('until i stop') || context.includes('without waiting for me');

    // Check click targets for high-risk operations
    if (toolName === 'click') {
      const matchedKeyword = this.highRiskKeywords.find(
        (kw) => new RegExp(`\\b${kw}\\b`, 'i').test(textTarget)
      );

      if (matchedKeyword && !(isAutoApply && matchedKeyword === 'submit')) {
        const isCritical = ['pay', 'buy', 'purchase', 'delete', 'transfer', 'order'].some((k) =>
          matchedKeyword.includes(k)
        );

        return {
          isHighRisk: true,
          riskLevel: isCritical ? 'high' : 'medium',
          prompt: `High-risk browser action detected ("${matchedKeyword}"). Do you want to proceed with clicking: "${params.text || params.selector || 'target element'}"?`
        };
      }
    }

    if (!isAutoApply && ((toolName === 'click' && (params.targetType === 'submit' || /submit application|send application|confirm application|finish application/i.test(textTarget))) ||
        ((toolName === 'typeText' && params.pressEnter || toolName === 'pressKey' && params.key === 'Enter') && /job|application|apply|submit|send|message/i.test(context)))) {
      return { isHighRisk: true, riskLevel: 'medium', prompt: `Review the entered details before submitting through "${params.targetLabel || 'this form'}". Approve this submission?` };
    }

    // Check typing into sensitive communication or form fields
    if (toolName === 'typeText') {
      const isMessageField = ['message', 'chat', 'comment', 'post', 'status', 'email', 'body'].some(
        (field) => textTarget.includes(field) || context.includes(field)
      );

      if (isMessageField && params.pressEnter) {
        return {
          isHighRisk: true,
          riskLevel: 'medium',
          prompt: `The agent is about to submit text input: "${params.text}". Do you want to send this?`
        };
      }
    }

    return {
      isHighRisk: false,
      prompt: '',
      riskLevel: 'medium'
    };
  }
}
