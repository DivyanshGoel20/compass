// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * Compass — 1% fee mint/redeem token on Base.
 * Fees accrue to reserves (intrinsic value rises for holders).
 * Optional feeRecipient receives half of fees to fund agent compute.
 * Based on Milk-style mechanics (basedmilk.com).
 */
interface IERC20Decimals {
    function decimals() external view returns (uint8);
}

contract Compass is ERC20 {
    using SafeERC20 for IERC20;

    IERC20 public immutable USDC;

    uint256 public constant FEE_BPS = 100; // 1%
    uint256 public constant BPS_DENOM = 10_000;
    uint256 public constant AGENT_FEE_HALF = 5000; // 50% of fee to agent (0.5% of tx)

    uint256 public totalReserves;
    address public feeRecipient; // agent treasury; optional
    address public owner;

    event Minted(address indexed user, uint256 usdcDeposited, uint256 comMinted);
    event Redeemed(address indexed user, uint256 comBurned, uint256 usdcReturned);
    event FeeRecipientUpdated(address indexed oldRecipient, address indexed newRecipient);

    constructor(address _usdc, address _feeRecipient) ERC20("Compass", "COM") {
        USDC = IERC20(_usdc);
        feeRecipient = _feeRecipient;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        address old = feeRecipient;
        feeRecipient = _feeRecipient;
        emit FeeRecipientUpdated(old, _feeRecipient);
    }

    function intrinsicValue() public view returns (uint256) {
        uint256 supply = totalSupply();
        if (supply == 0) return 1e6;
        return (totalReserves * 1e18) / supply;
    }

    function previewMint(uint256 usdcAmount) external view returns (uint256 comOut) {
        uint256 feeAdjusted = (usdcAmount * (BPS_DENOM - FEE_BPS)) / BPS_DENOM;
        uint256 price = intrinsicValue();
        comOut = (feeAdjusted * 1e18) / price;
    }

    function previewRedeem(uint256 comAmount) external view returns (uint256 usdcOut) {
        uint256 price = intrinsicValue();
        uint256 gross = (comAmount * price) / 1e18;
        usdcOut = (gross * (BPS_DENOM - FEE_BPS)) / BPS_DENOM;
    }

    function mint(uint256 usdcAmount) external returns (uint256 comMinted) {
        require(usdcAmount > 0, "Zero deposit");
        USDC.safeTransferFrom(msg.sender, address(this), usdcAmount);

        uint256 fee = (usdcAmount * FEE_BPS) / BPS_DENOM;
        uint256 toReserves = fee;
        if (feeRecipient != address(0)) {
            uint256 toAgent = (fee * AGENT_FEE_HALF) / BPS_DENOM;
            toReserves = fee - toAgent;
            USDC.safeTransfer(feeRecipient, toAgent);
        }
        uint256 feeAdjusted = usdcAmount - fee;
        uint256 price = intrinsicValue();

        if (totalSupply() == 0) {
            comMinted = feeAdjusted * 1e12;
        } else {
            comMinted = (feeAdjusted * 1e18) / price;
        }

        totalReserves += (feeAdjusted + toReserves);
        _mint(msg.sender, comMinted);
        emit Minted(msg.sender, usdcAmount, comMinted);
    }

    function redeem(uint256 comAmount) external returns (uint256 usdcReturned) {
        require(comAmount > 0, "Zero redeem");
        require(balanceOf(msg.sender) >= comAmount, "Insufficient COM");

        uint256 price = intrinsicValue();
        uint256 gross = (comAmount * price) / 1e18;
        uint256 fee = gross - (gross * (BPS_DENOM - FEE_BPS)) / BPS_DENOM;
        usdcReturned = gross - fee;

        if (feeRecipient != address(0)) {
            uint256 toAgent = (fee * AGENT_FEE_HALF) / BPS_DENOM;
            totalReserves -= (usdcReturned + toAgent);
            USDC.safeTransfer(feeRecipient, toAgent);
        } else {
            totalReserves -= usdcReturned;
        }

        _burn(msg.sender, comAmount);
        USDC.safeTransfer(msg.sender, usdcReturned);
        emit Redeemed(msg.sender, comAmount, usdcReturned);
    }
}
