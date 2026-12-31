'use client';

import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from '@/components/ai-elements/conversation';
import { Message, MessageContent, MessageResponse } from '@/components/ai-elements/message';
import { PromptInput, PromptInputMessage, PromptInputSubmit, PromptInputTextarea, PromptInputBody, PromptInputFooter, PromptInputTools, PromptInputSpeechButton } from '@/components/ai-elements/prompt-input';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { createClient } from '@/lib/supabase/client';
import { useChat } from '@ai-sdk/react';
import { MessageSquare } from 'lucide-react';
import { useRef, useState } from 'react';

export default function Chat() {
	const supabase = createClient();
	const [input, setInput] = useState('');
	const { messages, sendMessage, status } = useChat();

	const textareaRef = useRef<HTMLTextAreaElement>(null);

	const handleSubmit = (e: PromptInputMessage) => {
		// e.preventDefault();
		if (input.trim()) {
			sendMessage({ text: input });
			setInput('');
		}
	};

	return (

		<section className="h-full flex flex-col mx-auto w-full overflow-hidden max-h-dvh">

			<header className="flex h-16 shrink-0 items-center gap-2 justify-between px-4 relative">
				<div className="flex items-center gap-2">
					<SidebarTrigger className="-ml-1 text-bodyText selector1" />
					<Separator orientation="vertical" className="mr-2 h-4" />
					<h3 className='font-bold'>Medibot</h3>
				</div>
			</header>

			<Conversation>
				<ConversationContent className='max-w-2xl mx-auto'>
					{messages.length === 0 ? (
						<div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-6">
							<MessageSquare className="size-16 text-primary/60" />
							<div className="space-y-2">
								<h2 className="text-2xl font-bold">Welcome to Medibot</h2>
								<p className="text-muted-foreground max-w-md">
									I can help you set up medication reminders and answer health-related questions.
								</p>
							</div>
							<div className="grid gap-3 max-w-2xl w-full">
								<div className="text-left p-4 bg-muted/50 rounded-lg border">
									<h3 className="font-semibold mb-2">Example prompts:</h3>
									<ul className="space-y-2 text-sm text-muted-foreground">
										<li>• "Set up a reminder for Paracetamol 500mg, take 3 times a day at 8 AM, 2 PM, and 8 PM"</li>
										<li>• "Add my Vitamin C supplement, 1 tablet every morning at 7 AM"</li>
										<li>• "Show me my current medications"</li>
										<li>• "Remind me to take my blood pressure medicine every 6 hours"</li>
									</ul>
								</div>
							</div>
						</div>
					) : (
						messages.map((message) => (
							<Message from={message.role} key={message.id}>
								<MessageContent>
									{message.parts.map((part, i) => {
										switch (part.type) {
											case 'text':
												return (
													<MessageResponse key={`${message.id}-${i}`}>
														{part.text}
													</MessageResponse>
												);
											case 'tool-createMedication':
											case 'tool-createSchedule':
											case 'tool-getMedications':
											case 'tool-addResource':
											case 'tool-getInformation':
												return (
													<div key={`${message.id}-${i}`} className="my-2 p-3 bg-muted rounded-lg border">
														<p className="text-sm font-semibold mb-2 flex items-center gap-2">
															{part.state === 'output-available' ? (
																<span className="text-green-600">✓</span>
															) : (
																<span className="animate-pulse">⏳</span>
															)}
															<span className="capitalize">
																{part.type.replace('tool-', '').replace(/([A-Z])/g, ' $1').trim()}
															</span>
														</p>

														{/* Show input parameters */}
														<div className="mb-2">
															<p className="text-xs font-medium text-muted-foreground mb-1">Parameters:</p>
															<div className="text-xs bg-background p-2 rounded space-y-1">
																{Object.entries(part.input || {}).map(([key, value]) => (
																	<div key={key} className="flex gap-2">
																		<span className="font-medium text-muted-foreground">{key}:</span>
																		<span className="text-foreground">{JSON.stringify(value)}</span>
																	</div>
																))}
															</div>
														</div>

														{/* Show output */}
														{part.state === 'output-available' && part.output !== undefined && (() => {
															const output = part.output as any;
															return (
																<div className="mt-2 pt-2 border-t">
																	<p className="text-xs font-medium text-muted-foreground mb-1">Result:</p>
																	<div className="text-sm bg-background p-2 rounded">
																		{typeof output === 'object' && output !== null ? (
																			<div className="space-y-1">
																				{output.success === true && (
																					<div className="flex items-start gap-2">
																						<span className="text-green-600 font-bold">✓</span>
																						<span className="text-green-700">{output.message}</span>
																					</div>
																				)}
																				{output.success === false && (
																					<div className="flex items-start gap-2">
																						<span className="text-red-600 font-bold">✗</span>
																						<span className="text-red-700">{output.message || output.error}</span>
																					</div>
																				)}
																				{output.success === undefined && (
																					<pre className="text-xs overflow-x-auto whitespace-pre-wrap">
																						{JSON.stringify(output, null, 2)}
																					</pre>
																				)}
																			</div>
																		) : (
																			<span>{String(output)}</span>
																		)}
																	</div>
																</div>
															);
														})()}
													</div>
												);
											default:
												return null;
										}
									})}
								</MessageContent>
							</Message>
						))
					)}
				</ConversationContent>
				<ConversationScrollButton />
			</Conversation>

			<div className='grid px-4 pb-4 gap-y-2 max-w-2xl mx-auto w-full shrink-0'>
				<PromptInput
					onSubmit={handleSubmit}
					className="mt-4 w-full max-w-2xl mx-auto relative"
				>
					<PromptInputBody>
						<PromptInputTextarea
							ref={textareaRef}
							value={input}
							placeholder="Say something..."
							onChange={(e) => setInput(e.currentTarget.value)}
							className="pr-12"
						/>
					</PromptInputBody>

					<PromptInputFooter>

						<PromptInputTools>
							<PromptInputSpeechButton textareaRef={textareaRef} />
						</PromptInputTools>

						<PromptInputSubmit
							status={status === 'streaming' ? 'streaming' : 'ready'}
							disabled={!input.trim()}
							className="absolute bottom-1 right-1"
						/>
					</PromptInputFooter>
				</PromptInput>
			</div>


		</section>
	);
}