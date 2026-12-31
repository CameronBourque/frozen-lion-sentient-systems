// stubs.asm for GCC and Clang: docs/design/agents/dll/loading.md#two-ways-in

	.intel_syntax noprefix

	.data
	.globl g_targets
	.balign 8
g_targets:
	.set index, 0
	.altmacro

	.macro MakeTarget number
	.quad resolve_\number
	.endm

	.rept EXPORT_COUNT
	MakeTarget %index
	.set index, index + 1
	.endr

	.text

	.macro MakeStub number
	.globl stub_\number
stub_\number:
	jmp QWORD PTR [rip + g_targets + \number * 8]
resolve_\number:
	mov eax, \number
	jmp ResolveAndCall
	.endm

	.set index, 0
	.rept EXPORT_COUNT
	MakeStub %index
	.set index, index + 1
	.endr

// The call must not change the registers that hold the arguments.
	.seh_proc ResolveAndCall
ResolveAndCall:
	push rbx
	.seh_pushreg rbx
	sub rsp, 0x80
	.seh_stackalloc 0x80
	.seh_endprologue
	mov ebx, eax
	mov [rsp + 0x20], rcx
	mov [rsp + 0x28], rdx
	mov [rsp + 0x30], r8
	mov [rsp + 0x38], r9
	movups [rsp + 0x40], xmm0
	movups [rsp + 0x50], xmm1
	movups [rsp + 0x60], xmm2
	movups [rsp + 0x70], xmm3
	call EnsureGameDll
	mov rcx, [rsp + 0x20]
	mov rdx, [rsp + 0x28]
	mov r8, [rsp + 0x30]
	mov r9, [rsp + 0x38]
	movups xmm0, [rsp + 0x40]
	movups xmm1, [rsp + 0x50]
	movups xmm2, [rsp + 0x60]
	movups xmm3, [rsp + 0x70]
	lea rax, [rip + g_targets]
	mov rax, [rax + rbx * 8]
	add rsp, 0x80
	pop rbx
	jmp rax
	.seh_endproc
