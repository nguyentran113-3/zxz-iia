-- LocalScript: Bike Drag 201m - Speed Multiplier HUD (up to 1000x)
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")

-- Cấu hình
local MAX_MULTIPLIER = 1000
local MIN_MULTIPLIER = 1
local currentMultiplier = 1
local enabled = true

-- Xóa HUD cũ nếu respawn
local oldGui = playerGui:FindFirstChild("DragSpeedHUD")
if oldGui then
	oldGui:Destroy()
end

-- Tạo ScreenGui
local screenGui = Instance.new("ScreenGui")
screenGui.Name = "DragSpeedHUD"
screenGui.ResetOnSpawn = false
screenGui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
screenGui.Parent = playerGui

-- Khung chính (HUD hiện đại, bo góc, viền sáng)
local frame = Instance.new("Frame")
frame.Name = "MainPanel"
frame.Size = UDim2.new(0, 320, 0, 175)
frame.Position = UDim2.new(0.5, -160, 0.78, -90)
frame.BackgroundColor3 = Color3.fromRGB(16, 18, 24)
frame.BackgroundTransparency = 0.08
frame.BorderSizePixel = 0
frame.Active = true
frame.Draggable = true -- Cho phép kéo thả HUD (hoặc dùng custom drag bên dưới)
frame.Parent = screenGui

local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 14)
corner.Parent = frame

local stroke = Instance.new("UIStroke")
stroke.Color = Color3.fromRGB(0, 210, 255)
stroke.Thickness = 1.5
stroke.Transparency = 0.25
stroke.Parent = frame

local gradient = Instance.new("UIGradient")
gradient.Color = ColorSequence.new{
	ColorSequenceKeypoint.new(0, Color3.fromRGB(24, 28, 38)),
	ColorSequenceKeypoint.new(1, Color3.fromRGB(12, 14, 20))
}
gradient.Rotation = 90
gradient.Parent = frame

-- Header
local title = Instance.new("TextLabel")
title.Size = UDim2.new(1, -90, 0, 34)
title.Position = UDim2.new(0, 14, 0, 6)
title.BackgroundTransparency = 1
title.Text = "BIKE DRAG 201M • HUD"
title.TextColor3 = Color3.fromRGB(240, 248, 255)
title.TextXAlignment = Enum.TextXAlignment.Left
title.Font = Enum.Enum.Font.GothamBold
title.TextSize = 15
title.Parent = frame

local badge = Instance.new("TextLabel")
badge.Size = UDim2.new(0, 64, 0, 22)
badge.Position = UDim2.new(1, -78, 0, 12)
badge.BackgroundColor3 = Color3.fromRGB(0, 175, 230)
badge.Text = "1x"
badge.TextColor3 = Color3.new(1, 1, 1)
badge.Font = Enum.Enum.Font.GothamBold
badge.TextSize = 12
badge.Parent = frame
Instance.new("UICorner", badge).CornerRadius = UDim.new(0, 8)

-- Trạng thái xe & tốc độ thực tế
local statusLabel = Instance.new("TextLabel")
statusLabel.Size = UDim2.new(1, -28, 0, 20)
statusLabel.Position = UDim2.new(0, 14, 0, 40)
statusLabel.BackgroundTransparency = 1
statusLabel.Text = "Xe: Chưa ngồi xe | 0 SPS"
statusLabel.TextColor3 = Color3.fromRGB(165, 180, 200)
statusLabel.TextXAlignment = Enum.TextXAlignment.Left
statusLabel.Font = Enum.Enum.Font.GothamMedium
statusLabel.TextSize = 12
statusLabel.Parent = frame

-- Thanh kéo Slider (dùng thang log để dễ chỉnh từ 1x đến 1000x)
local sliderBg = Instance.new("Frame")
sliderBg.Name = "SliderBg"
sliderBg.Size = UDim2.new(1, -28, 0, 14)
sliderBg.Position = UDim2.new(0, 14, 0, 74)
sliderBg.BackgroundColor3 = Color3.fromRGB(35, 42, 58)
sliderBg.BorderSizePixel = 0
sliderBg.Parent = frame
Instance.new("UICorner", sliderBg).CornerRadius = UDim.new(1, 0)

local sliderFill = Instance.new("Frame")
sliderFill.Size = UDim2.new(0, 0, 1, 0)
sliderFill.BackgroundColor3 = Color3.fromRGB(0, 220, 255)
sliderFill.BorderSizePixel = 0
sliderFill.Parent = sliderBg
Instance.new("UICorner", sliderFill).CornerRadius = UDim.new(1, 0)

local knob = Instance.new("TextButton")
knob.Size = UDim2.new(0, 22, 0, 22)
knob.Position = UDim2.new(0, -11, 0.5, -11)
knob.BackgroundColor3 = Color3.new(1, 1, 1)
knob.Text = ""
knob.AutoButtonColor = false
knob.Parent = sliderBg
Instance.new("UICorner", knob).CornerRadius = UDim.new(1, 0)

-- Nút preset nhanh & Toggle
local function makeBtn(text, posX, width, color)
	local btn = Instance.new("TextButton")
	btn.Size = UDim2.new(0, width, 0, 32)
	btn.Position = UDim2.new(0, posX, 0, 104)
	btn.BackgroundColor3 = color
	btn.Text = text
	btn.TextColor3 = Color3.new(1, 1, 1)
	btn.Font = Enum.Enum.Font.GothamBold
	btn.TextSize = 12
	btn.Parent = frame
	Instance.new("UICorner", btn).CornerRadius = UDim.new(0, 8)
	return btn
end

local btn1x = makeBtn("1x", 14, 52, Color3.fromRGB(45, 52, 68))
local btn50x = makeBtn("50x", 72, 56, Color3.fromRGB(30, 110, 165))
local btn1000x = makeBtn("1000x", 134, 74, Color3.fromRGB(220, 55, 95))
local btnToggle = makeBtn("ON", 214, 92, Color3.fromRGB(22, 163, 74))

local hint = Instance.new("TextLabel")
hint.Size = UDim2.new(1, -28, 0, 20)
hint.Position = UDim2.new(0, 14, 0, 145)
hint.BackgroundTransparency = 1
hint.Text = "Phím [RightShift] ẩn/hiện HUD • Thang log 1x → 1000x"
hint.TextColor3 = Color3.fromRGB(120, 135, 155)
hint.TextXAlignment = Enum.TextXAlignment.Left
hint.Font = Enum.Enum.Font.Gotham
hint.TextSize = 11
hint.Parent = frame

-- Chuyển đổi 0..1 <-> 1..1000 (log scale)
local function alphaToMultiplier(alpha)
	alpha = math.clamp(alpha, 0, 1)
	return math.floor((MIN_MULTIPLIER * (MAX_MULTIPLIER / MIN_MULTIPLIER) ^ alpha) + 0.5)
end

local function multiplierToAlpha(mult)
	mult = math.clamp(mult, MIN_MULTIPLIER, MAX_MULTIPLIER)
	return math.log(mult / MIN_MULTIPLIER) / math.log(MAX_MULTIPLIER / MIN_MULTIPLIER)
end

local function setMultiplier(mult)
	currentMultiplier = math.clamp(math.floor(mult + 0.5), MIN_MULTIPLIER, MAX_MULTIPLIER)
	local alpha = multiplierToAlpha(currentMultiplier)
	sliderFill.Size = UDim2.new(alpha, 0, 1, 0)
	knob.Position = UDim2.new(alpha, -11, 0.5, -11)
	badge.Text = tostring(currentMultiplier) .. "x"
end

-- Xử lý kéo slider
local dragging = false

local function updateFromInput(input)
	local absPos = sliderBg.AbsolutePosition.X
	local absSize = sliderBg.AbsoluteSize.X
	if absSize <= 0 then return end
	local alpha = (input.Position.X - absPos) / absSize
	setMultiplier(alphaToMultiplier(alpha))
end

knob.InputBegan:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		dragging = true
	end
end)

sliderBg.InputBegan:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		dragging = true
		updateFromInput(input)
	end
end)

UserInputService.InputChanged:Connect(function(input)
	if dragging and (input.UserInputType == Enum.UserInputType.MouseMovement or input.UserInputType == Enum.UserInputType.Touch) then
		updateFromInput(input)
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		dragging = false
	end
end)

-- Nút preset
btn1x.MouseButton1Click:Connect(function() setMultiplier(1) end)
btn50x.MouseButton1Click:Connect(function() setMultiplier(50) end)
btn1000x.MouseButton1Click:Connect(function() setMultiplier(1000) end)

btnToggle.MouseButton1Click:Connect(function()
	enabled = not enabled
	btnToggle.Text = enabled and "ON" or "OFF"
	btnToggle.BackgroundColor3 = enabled and Color3.fromRGB(22, 163, 74) or Color3.fromRGB(100, 116, 139)
end)

-- Ẩn/hiện HUD bằng RightShift
UserInputService.InputBegan:Connect(function(input, processed)
	if not processed and input.KeyCode == Enum.KeyCode.RightShift then
		frame.Visible = not frame.Visible
	end
end)

-- Tìm ghế xe người chơi đang ngồi
local function getActiveSeat()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid and humanoid.SeatPart then
		local part = humanoid.SeatPart
		if part:IsA("VehicleSeat") or part:IsA("Seat") then
			return part
		end
	end
	return nil
end

-- Áp dụng boost tốc độ theo hướng mũi xe
RunService.Heartbeat:Connect(function(dt)
	local seat = getActiveSeat()
	if not seat then
		statusLabel.Text = "Xe: Chưa ngồi xe | 0 SPS"
		return
	end

	local speed = seat.AssemblyLinearVelocity.Magnitude
	statusLabel.Text = string.format("Xe: %s | %.0f SPS", seat.Name, speed)

	if not enabled or currentMultiplier <= 1 then
		return
	end

	-- Tăng tốc nhẹ theo khung hình để tránh nổ vật lý tức thì ở 1000x
	local forward = seat.CFrame.LookVector
	local targetBoost = math.min(currentMultiplier, 1000) * 1.35 * dt
	local currentVel = seat.AssemblyLinearVelocity
	local cappedSpeed = math.min(speed + targetBoost, 12000) -- trần an toàn tránh NaN/fling

	local direction = speed > 1 and currentVel.Unit or forward
	seat.AssemblyLinearVelocity = direction * cappedSpeed
end)

setMultiplier(1)
